import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getDefaultDemoUser,
  getUserProgressSnapshot,
  listUserChallengeHistory,
  listUserXpTransactions,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = (await getCurrentUser()) || await getDefaultDemoUser();
    if (!user) {
      return NextResponse.json(
        { error: "Akun pengguna tidak ditemukan." },
        { status: 401 }
      );
    }

    const snapshot = await getUserProgressSnapshot(user.id);
    const history = await listUserChallengeHistory(user.id, 15);
    const transactions = await listUserXpTransactions(user.id, 30);

    return NextResponse.json(
      {
        user,
        snapshot,
        history,
        transactions,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    console.error("[GET /api/progress] error:", err);
    return NextResponse.json(
      { error: "Gagal memuat progress pengguna." },
      { status: 500 }
    );
  }
}
