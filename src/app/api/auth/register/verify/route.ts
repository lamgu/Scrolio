import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import {
  createUser,
  deletePendingEmailVerification,
  getPendingEmailVerification,
  getUserByEmail,
  incrementPendingEmailVerificationAttempts,
} from "@/lib/db";
import {
  OTP_MAX_ATTEMPTS,
  checkSlidingRateLimit,
  extractClientIp,
  verifyVerificationCodeHash,
} from "@/lib/email-verification";
import { verifyEmailCodeSchema } from "@/lib/types";

export async function POST(request: Request) {
  const clientIp = extractClientIp(request);
  const ipLimit = checkSlidingRateLimit(
    `otp-verify-ip:${clientIp}`,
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

  if (await getUserByEmail(email)) {
    await deletePendingEmailVerification(email);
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
          "Kode verifikasi tidak ditemukan atau sudah kedaluwarsa. Silakan kirim ulang kode.",
      },
      { status: 404 }
    );
  }

  if (Date.now() > Date.parse(pending.expires_at)) {
    return NextResponse.json(
      {
        error: "Kode verifikasi sudah kedaluwarsa. Silakan kirim ulang kode.",
      },
      { status: 410 }
    );
  }

  if (pending.attempts >= OTP_MAX_ATTEMPTS) {
    return NextResponse.json(
      {
        error:
          "Terlalu banyak percobaan salah. Silakan kirim ulang kode verifikasi baru.",
      },
      { status: 429 }
    );
  }

  const isMatch = verifyVerificationCodeHash(email, code, pending.code_hash);
  if (!isMatch) {
    const nextAttempts = await incrementPendingEmailVerificationAttempts(email);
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

  try {
    const user = await createUser({
      email: pending.email,
      password_hash: pending.password_hash,
      display_name: pending.display_name ?? undefined,
      gender: pending.gender,
      birth_year: pending.birth_year,
      email_verified: true,
    });

    await deletePendingEmailVerification(email);
    await setSessionCookie(user);

    return NextResponse.json(
      {
        user,
        redirectTo: user.onboarding_completed ? "/" : "/onboarding",
        message: "Email terverifikasi! Selamat datang di Scrolio.",
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message.includes("UNIQUE constraint failed")) {
      return NextResponse.json(
        { error: "Email atau username sudah terdaftar." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyelesaikan verifikasi." },
      { status: 500 }
    );
  }
}
