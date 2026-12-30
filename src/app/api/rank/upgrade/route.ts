import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { upgradeUserRank } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Secure manual Rank Upgrade endpoint:
 * - Strictly authenticated via server session cookie.
 * - Ignores any client-supplied XP or target rank values (anti-tampering).
 * - Advances strictly 1 rank tier only when all 3 Learning Maps meet the requirement.
 */
export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Autentikasi diperlukan untuk menaikkan Rank." },
        { status: 401 }
      );
    }

    const result = await upgradeUserRank(user.id);
    if (!result.ok) {
      const status =
        result.code === "USER_NOT_FOUND"
          ? 404
          : result.code === "ALREADY_UPGRADED"
          ? 409
          : 400;
      return NextResponse.json(result, {
        status,
        headers: { "Cache-Control": "no-store" },
      });
    }

    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("[POST /api/rank/upgrade] error:", err);
    return NextResponse.json(
      { error: "Gagal memproses kenaikan Rank." },
      { status: 500 }
    );
  }
}
