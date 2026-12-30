import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getDefaultDemoUser,
  getUserEnergyState,
  listUserEnergyTransactions,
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

    const energy = await getUserEnergyState(user.id);
    const transactions = await listUserEnergyTransactions(user.id, 15);

    return NextResponse.json(
      { energy, transactions },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    console.error("[GET /api/energy] error:", err);
    return NextResponse.json(
      { error: "Gagal memuat status energi." },
      { status: 500 }
    );
  }
}
