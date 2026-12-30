import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getDefaultDemoUser, refundChallengeSessionEnergy } from "@/lib/db";

export const dynamic = "force-dynamic";

const refundSchema = z.object({
  sessionId: z.string().trim().min(1),
  reason: z.string().trim().max(240).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = refundSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Permintaan refund energi tidak valid." },
        { status: 400 }
      );
    }

    const user = (await getCurrentUser()) || await getDefaultDemoUser();
    if (!user) {
      return NextResponse.json(
        { error: "Akun pengguna tidak ditemukan." },
        { status: 401 }
      );
    }

    const res = await refundChallengeSessionEnergy({
      sessionId: parsed.data.sessionId,
      userId: user.id,
      reason: parsed.data.reason,
    });

    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }

    return NextResponse.json(
      { ok: true, refunded: res.refunded, energy: res.energy },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[POST /api/challenges/session/refund] error:", err);
    return NextResponse.json(
      { error: "Gagal memproses refund energi." },
      { status: 500 }
    );
  }
}
