import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth";
import {
  deletePasswordResetRecord,
  getPasswordResetRecord,
  updateUserPassword,
} from "@/lib/db";
import {
  checkSlidingRateLimit,
  extractClientIp,
  verifyResetTokenHash,
} from "@/lib/email-verification";
import { resetPasswordSchema } from "@/lib/types";

export async function POST(request: Request) {
  const clientIp = extractClientIp(request);
  const ipLimit = checkSlidingRateLimit(
    `pwd-reset-commit-ip:${clientIp}`,
    10,
    15 * 60 * 1000
  );
  if (!ipLimit.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak percobaan. Coba lagi dalam ${ipLimit.retryAfterSeconds} detik.`,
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

  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Data reset password tidak valid.",
      },
      { status: 400 }
    );
  }

  const { email, resetToken, password } = parsed.data;
  const record = await getPasswordResetRecord(email);
  if (
    !record ||
    !record.reset_token_hash ||
    !record.reset_token_expires_at
  ) {
    return NextResponse.json(
      {
        error:
          "Sesi reset password tidak ditemukan atau sudah kedaluwarsa. Ulangi proses verifikasi.",
      },
      { status: 401 }
    );
  }

  if (Date.now() > Date.parse(record.reset_token_expires_at)) {
    await deletePasswordResetRecord(email);
    return NextResponse.json(
      {
        error:
          "Sesi reset password sudah kedaluwarsa. Silakan minta kode baru.",
      },
      { status: 410 }
    );
  }

  const tokenValid = verifyResetTokenHash(
    email,
    resetToken,
    record.reset_token_hash
  );
  if (!tokenValid) {
    return NextResponse.json(
      { error: "Token reset password tidak valid." },
      { status: 401 }
    );
  }

  const newHash = hashPassword(password);
  const updated = await updateUserPassword(record.user_id, newHash);
  await deletePasswordResetRecord(email);

  if (!updated) {
    return NextResponse.json(
      { error: "Akun pengguna tidak ditemukan." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    ok: true,
    message: "Password berhasil diperbarui. Silakan masuk dengan password baru.",
  });
}
