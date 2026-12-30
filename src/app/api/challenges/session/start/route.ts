import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getContentById,
  getDefaultDemoUser,
  startOrResumeChallengeSession,
} from "@/lib/db";
import { startSessionInputSchema } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = startSessionInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Parameter memulai challenge tidak valid." },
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

    const content = await getContentById(parsed.data.challengeId, true);
    if (!content) {
      return NextResponse.json(
        { error: "Konten challenge tidak ditemukan atau belum dipublikasikan." },
        { status: 404 }
      );
    }

    const outcome = await startOrResumeChallengeSession({
      userId: user.id,
      challengeId: content.id,
      nodeId: parsed.data.nodeId,
      selectedLevel: parsed.data.selectedLevel,
    });

    if (!outcome.ok) {
      return NextResponse.json(
        {
          ok: false,
          code: outcome.code,
          error: "Energi tidak cukup untuk memulai challenge baru.",
          energy: outcome.energy,
        },
        {
          status: 402,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        resumed: outcome.resumed,
        session: outcome.session,
        energy: outcome.energy,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    console.error("[POST /api/challenges/session/start] error:", err);
    return NextResponse.json(
      { error: "Gagal memulai sesi challenge." },
      { status: 500 }
    );
  }
}
