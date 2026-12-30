import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getRankOverviewForUser } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Autentikasi diperlukan untuk melihat Rank." },
        { status: 401 }
      );
    }

    const overview = await getRankOverviewForUser(user.id);
    return NextResponse.json(overview, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("[GET /api/rank] error:", err);
    return NextResponse.json(
      { error: "Gagal memuat data Rank pengguna." },
      { status: 500 }
    );
  }
}
