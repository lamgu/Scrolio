import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { updateUserProfile } from "@/lib/db";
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
    const updatedUser = updateUserProfile(sessionUser.id, {
      onboarding_completed: parsed.data.completed,
      skill_level: parsed.data.skill_level,
      discovery_source: parsed.data.discovery_source,
    });

    if (!updatedUser) {
      return NextResponse.json(
        { error: "Akun pengguna tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      user: updatedUser,
      redirectTo: "/",
      message: "Onboarding selesai. Selamat belajar di Scrolio!",
    });
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyimpan status onboarding." },
      { status: 500 }
    );
  }
}
