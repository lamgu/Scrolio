import { NextResponse } from "next/server";
import { getUserWithPasswordByEmail } from "@/lib/db";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { loginInputSchema } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid." },
        { status: 400 }
      );
    }

    const requireAdmin = Boolean(body?.requireAdmin);
    const record = getUserWithPasswordByEmail(parsed.data.email);

    if (!record || !verifyPassword(parsed.data.password, record.password_hash)) {
      return NextResponse.json(
        { error: "Email atau password salah." },
        { status: 401 }
      );
    }

    if (requireAdmin && record.user.role !== "admin") {
      return NextResponse.json(
        { error: "Akses ditolak. Akun ini tidak memiliki role administrator." },
        { status: 403 }
      );
    }

    await setSessionCookie(record.user);

    return NextResponse.json({
      user: record.user,
      redirectTo: record.user.role === "admin" && requireAdmin ? "/admin" : "/",
    });
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses login." },
      { status: 500 }
    );
  }
}
