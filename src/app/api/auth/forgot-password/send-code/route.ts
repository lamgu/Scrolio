import { NextResponse } from "next/server";
import {
  getPasswordResetRecord,
  getUserByEmail,
  upsertPasswordResetCode,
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
import { forgotPasswordEmailSchema } from "@/lib/types";

export async function POST(request: Request) {
  const clientIp = extractClientIp(request);
  const ipLimit = checkSlidingRateLimit(
    `pwd-reset-send-ip:${clientIp}`,
    10,
    15 * 60 * 1000
  );
  if (!ipLimit.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak permintaan reset. Coba lagi dalam ${ipLimit.retryAfterSeconds} detik.`,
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

  const parsed = forgotPasswordEmailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Email tidak valid." },
      { status: 400 }
    );
  }

  const { email } = parsed.data;
  const user = await getUserByEmail(email);
  if (!user) {
    return NextResponse.json(
      { error: "Email tidak terdaftar di Scrolio." },
      { status: 404 }
    );
  }

  const existing = await getPasswordResetRecord(email);
  if (existing) {
    const remaining = computeResendRemainingSeconds(existing.last_sent_at);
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
    const codeHash = hashVerificationCode(email, code, "reset");
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);

    const delivery = await sendVerificationEmail({
      to: email,
      code,
      purpose: "reset",
    });

    await upsertPasswordResetCode({
      email,
      user_id: user.id,
      code_hash: codeHash,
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
        : "Gagal mengirim kode reset password.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
