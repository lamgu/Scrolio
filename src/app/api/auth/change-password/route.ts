import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, hashPassword, verifyPassword } from "@/lib/auth";
import { getUserWithPasswordByEmail, updateUserPassword } from "@/lib/db";

const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Password saat ini wajib diisi.")
      .max(128, "Password terlalu panjang."),
    newPassword: z
      .string()
      .min(6, "Password baru minimal 6 karakter.")
      .max(128, "Password baru maksimal 128 karakter."),
    confirmPassword: z
      .string()
      .min(1, "Konfirmasi password baru wajib diisi."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Konfirmasi password tidak cocok.",
    path: ["confirmPassword"],
  });

export async function POST(request: Request) {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return NextResponse.json(
      { error: "Autentikasi diperlukan untuk mengubah password." },
      { status: 401 }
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

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message || "Data perubahan password tidak valid.",
      },
      { status: 400 }
    );
  }

  const { currentPassword, newPassword } = parsed.data;
  const userWithPwd = await getUserWithPasswordByEmail(sessionUser.email);
  if (!userWithPwd || userWithPwd.user.id !== sessionUser.id) {
    return NextResponse.json(
      { error: "Akun pengguna tidak ditemukan." },
      { status: 404 }
    );
  }

  if (!verifyPassword(currentPassword, userWithPwd.password_hash)) {
    return NextResponse.json(
      { error: "Password saat ini tidak sesuai." },
      { status: 400 }
    );
  }

  if (currentPassword === newPassword) {
    return NextResponse.json(
      { error: "Password baru harus berbeda dari password saat ini." },
      { status: 400 }
    );
  }

  const nextHash = hashPassword(newPassword);
  const updated = await updateUserPassword(sessionUser.id, nextHash);
  if (!updated) {
    return NextResponse.json(
      { error: "Gagal memperbarui password." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    message:
      sessionUser.preferred_language === "en"
        ? "Password updated successfully."
        : "Password berhasil diperbarui.",
  });
}
