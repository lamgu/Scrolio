import { NextResponse } from "next/server";
import {
  getPasswordResetRecord,
  incrementPasswordResetAttempts,
  issuePasswordResetToken,
} from "@/lib/db";
import {
  OTP_EXPIRY_MINUTES,
  OTP_MAX_ATTEMPTS,
  checkSlidingRateLimit,
  extractClientIp,
  generateResetToken,
  hashResetToken,
  verifyVerificationCodeHash,
} from "@/lib/email-verification";
import { verifyEmailCodeSchema } from "@/lib/types";

export async function POST(request: Request) {
  const clientIp = extractClientIp(request);
  const ipLimit = checkSlidingRateLimit(
    `pwd-reset-verify-ip:${clientIp}`,
    15,
    15 * 60 * 1000
  );
  if (!ipLimit.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak percobaan verifikasi. Coba lagi dalam ${ipLimit.retryAfterSeconds} detik.`,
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

  const parsed = verifyEmailCodeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Kode verifikasi harus 6 digit angka.",
      },
      { status: 400 }
    );
  }

  const { email, code } = parsed.data;
  const record = await getPasswordResetRecord(email);
  if (!record || !record.code_hash) {
    return NextResponse.json(
      {
        error:
          "Kode verifikasi tidak ditemukan atau sudah digunakan. Silakan kirim ulang kode.",
      },
      { status: 404 }
    );
  }

  if (Date.now() > Date.parse(record.expires_at)) {
    return NextResponse.json(
      {
        error: "Kode verifikasi sudah kedaluwarsa. Silakan kirim ulang kode.",
      },
      { status: 410 }
    );
  }

  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    return NextResponse.json(
      {
        error:
          "Terlalu banyak percobaan salah. Silakan kirim ulang kode baru.",
      },
      { status: 429 }
    );
  }

  const isMatch = verifyVerificationCodeHash(
    email,
    code,
    record.code_hash,
    "reset"
  );
  if (!isMatch) {
    const nextAttempts = await incrementPasswordResetAttempts(email);
    const remainingTries = Math.max(0, OTP_MAX_ATTEMPTS - nextAttempts);
    return NextResponse.json(
      {
        error:
          remainingTries > 0
            ? `Kode verifikasi salah. Sisa ${remainingTries} percobaan.`
            : "Terlalu banyak percobaan salah. Silakan kirim ulang kode baru.",
      },
      { status: 400 }
    );
  }

  // Exchange verified 6-digit OTP for a cryptographic single-use reset token
  const resetToken = generateResetToken();
  const resetTokenHash = hashResetToken(email, resetToken);
  const tokenExpiresAt = new Date(
    Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000
  ).toISOString();

  await issuePasswordResetToken({
    email,
    reset_token_hash: resetTokenHash,
    reset_token_expires_at: tokenExpiresAt,
  });

  return NextResponse.json({
    ok: true,
    resetToken,
  });
}
