import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { updateUserProfile } from "@/lib/db";
import { LANGUAGE_COOKIE_NAME } from "@/lib/i18n";
import { onboardingUpdateSchema } from "@/lib/types";

export async function POST(request: Request) {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return NextResponse.json(
      { error: "Autentikasi diperlukan untuk menyelesaikan onboarding." },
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

  const parsed = onboardingUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data onboarding tidak valid." },
      { status: 400 }
    );
  }

  try {
    const updatedUser = await updateUserProfile(sessionUser.id, {
      onboarding_completed: parsed.data.completed,
      display_name: parsed.data.display_name,
      preferred_language: parsed.data.preferred_language,
      favorite_social_media: parsed.data.favorite_social_media,
      daily_social_media_duration: parsed.data.daily_social_media_duration,
      skill_level: parsed.data.skill_level,
      discovery_source: parsed.data.discovery_source,
    });

    if (!updatedUser) {
      return NextResponse.json(
        { error: "Akun pengguna tidak ditemukan." },
        { status: 404 }
      );
    }

    const response = NextResponse.json({
      user: updatedUser,
      redirectTo: "/",
      message:
        updatedUser.preferred_language === "en"
          ? "Onboarding completed. Welcome to Scrolio!"
          : "Onboarding selesai. Selamat belajar di Scrolio!",
    });

    response.cookies.set(LANGUAGE_COOKIE_NAME, updatedUser.preferred_language, {
      httpOnly: false,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyimpan status onboarding." },
      { status: 500 }
    );
  }
}
