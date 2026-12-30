import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getUserStreakState } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Autentikasi diperlukan." },
        { status: 401 }
      );
    }
    const streak = await getUserStreakState(user.id);

    return NextResponse.json(streak, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("[GET /api/streak] error:", err);
    return NextResponse.json(
      { error: "Gagal memuat data Daily Streak." },
      { status: 500 }
    );
  }
}
