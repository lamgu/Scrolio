import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { updateUserProfile, UsernameTakenError } from "@/lib/db";
import { LANGUAGE_COOKIE_NAME } from "@/lib/i18n";
import { profileUpdateSchema } from "@/lib/types";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Autentikasi diperlukan untuk mengakses profil." },
      { status: 401 }
    );
  }
  return NextResponse.json({ user });
}

export async function PATCH(request: Request) {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return NextResponse.json(
      { error: "Autentikasi diperlukan untuk memperbarui profil." },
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

  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data profil tidak valid." },
      { status: 400 }
    );
  }

  try {
    // Always scope update strictly to the authenticated session user's ID
    const updatedUser = await updateUserProfile(sessionUser.id, parsed.data);
    if (!updatedUser) {
      return NextResponse.json(
        { error: "Akun pengguna tidak ditemukan." },
        { status: 404 }
      );
    }

    const response = NextResponse.json({
      user: updatedUser,
      message:
        updatedUser.preferred_language === "en"
          ? "Profile changes saved."
          : "Perubahan profil berhasil disimpan.",
    });

    if (parsed.data.preferred_language) {
      response.cookies.set(
        LANGUAGE_COOKIE_NAME,
        updatedUser.preferred_language,
        {
          httpOnly: false,
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24 * 365,
        }
      );
    }

    return response;
  } catch (err) {
    if (err instanceof UsernameTakenError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyimpan perubahan profil." },
      { status: 500 }
    );
  }
}
