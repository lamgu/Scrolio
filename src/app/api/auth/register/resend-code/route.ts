import { NextResponse } from "next/server";
import {
  getPendingEmailVerification,
  getUserByEmail,
  upsertPendingEmailVerification,
} from "@/lib/db";
import {
  OTP_EXPIRY_MINUTES,
  OTP_RESEND_COOLDOWN_SECONDS,
  checkSlidingRateLimit,
  computeResendRemainingSeconds,
  extractClientIp,
  generateVerificationCode,
  hashVerificationCode,
  sendVerificationEmail,
} from "@/lib/email-verification";
import { resendEmailCodeSchema } from "@/lib/types";

export async function POST(request: Request) {
  const clientIp = extractClientIp(request);
  const ipLimit = checkSlidingRateLimit(
    `otp-send-ip:${clientIp}`,
    10,
    15 * 60 * 1000
  );
  if (!ipLimit.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak permintaan kirim ulang. Coba lagi dalam ${ipLimit.retryAfterSeconds} detik.`,
        retryAfterSeconds: ipLimit.retryAfterSeconds,
      },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const parsed = resendEmailCodeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Email tidak valid." },
      { status: 400 }
    );
  }

  const { email } = parsed.data;

  if (await getUserByEmail(email)) {
    return NextResponse.json(
      { error: "Email sudah terdaftar. Silakan masuk." },
      { status: 409 }
    );
  }

  const pending = await getPendingEmailVerification(email);
  if (!pending) {
    return NextResponse.json(
      {
        error:
          "Sesi pendaftaran tidak ditemukan. Silakan isi form daftar kembali.",
      },
      { status: 404 }
    );
  }

  // Strictly enforce 60-second resend cooldown on the server
  const remaining = computeResendRemainingSeconds(pending.last_sent_at);
  if (remaining > 0) {
    return NextResponse.json(
      {
        error: `Tunggu ${remaining} detik sebelum mengirim ulang kode.`,
        retryAfterSeconds: remaining,
      },
      { status: 429 }
    );
  }

  try {
    const code = generateVerificationCode();
    const codeHash = hashVerificationCode(email, code);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);

    const delivery = await sendVerificationEmail({ to: email, code });

    await upsertPendingEmailVerification({
      email,
      code_hash: codeHash,
      password_hash: pending.password_hash,
      display_name: pending.display_name,
      gender: pending.gender,
      birth_year: pending.birth_year,
      last_sent_at: now.toISOString(),
      expires_at: expiresAt.toISOString(),
    });

    return NextResponse.json({
      ok: true,
      email,
      cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      expiresInMinutes: OTP_EXPIRY_MINUTES,
      deliveredVia: delivery.deliveredVia,
      ...(delivery.devCode ? { devCode: delivery.devCode } : {}),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal mengirim ulang kode.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
