import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getUserDailyQuestsForPeriod } from "@/lib/db";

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
    const payload = await getUserDailyQuestsForPeriod(user.id);

    return NextResponse.json(payload, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("[GET /api/daily-quests] error:", err);
    return NextResponse.json(
      { error: "Gagal memuat Daily Quest." },
      { status: 500 }
    );
  }
}
