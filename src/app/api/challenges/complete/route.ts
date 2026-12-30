import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  completeChallengeAndAwardXp,
  getContentById,
  getDefaultDemoUser,
} from "@/lib/db";
import { challengeCompletionInputSchema } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = challengeCompletionInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data penyelesaian challenge tidak valid.",
          issues: parsed.error.flatten(),
        },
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

    const data = parsed.data;
    const content = await getContentById(data.challengeId, true);
    if (!content) {
      return NextResponse.json(
        { error: "Konten challenge tidak ditemukan atau belum dipublikasikan." },
        { status: 404 }
      );
    }

    const result = await completeChallengeAndAwardXp({
      userId: user.id,
      challengeId: content.id,
      attemptToken: data.attemptToken,
      nodeId: data.nodeId,
      mapId: data.mapId,
      selectedLevel: data.selectedLevel,
      stageDurations: data.stageDurations,
      answers: data.answers,
      recordingDurationSec: data.recordingDurationSec,
    });

    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("[POST /api/challenges/complete] error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan hasil challenge dan XP." },
      { status: 500 }
    );
  }
}
