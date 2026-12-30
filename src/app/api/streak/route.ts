import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getUserStreakState } from "@/lib/db";
import { buildGuestStreakState } from "@/lib/streak";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    const streak = user
      ? await getUserStreakState(user.id)
      : buildGuestStreakState();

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
