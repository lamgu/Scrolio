import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth";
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
import { registerInputSchema } from "@/lib/types";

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
        error: `Terlalu banyak permintaan kode. Coba lagi dalam ${ipLimit.retryAfterSeconds} detik.`,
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

  const parsed = registerInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message || "Input registrasi tidak valid.",
      },
      { status: 400 }
    );
  }

  const { email, password, display_name, gender, birth_year } = parsed.data;

  // Reject if account already exists
  const existingUser = await getUserByEmail(email);
  if (existingUser) {
    return NextResponse.json(
      {
        error: "Email sudah terdaftar. Silakan masuk atau gunakan email lain.",
      },
      { status: 409 }
    );
  }

  // Respect server-side 60-second cooldown if same email just requested a code
  const existingPending = await getPendingEmailVerification(email);
  if (existingPending) {
    const remaining = computeResendRemainingSeconds(
      existingPending.last_sent_at
    );
    if (remaining > 0) {
      return NextResponse.json(
        {
          error: `Tunggu ${remaining} detik sebelum meminta kode baru.`,
          retryAfterSeconds: remaining,
        },
        { status: 429 }
      );
    }
  }

  try {
    const code = generateVerificationCode();
    const codeHash = hashVerificationCode(email, code);
    const passwordHash = hashPassword(password);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);

    const delivery = await sendVerificationEmail({ to: email, code });

    await upsertPendingEmailVerification({
      email,
      code_hash: codeHash,
      password_hash: passwordHash,
      display_name: display_name ?? null,
      gender,
      birth_year,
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
      err instanceof Error
        ? err.message
        : "Gagal mengirim kode verifikasi email.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
