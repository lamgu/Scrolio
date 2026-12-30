import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDefaultDemoUser, saveChallengeSessionDraft } from "@/lib/db";
import { updateSessionDraftSchema } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const parsed = updateSessionDraftSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data draft sesi challenge tidak valid." },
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

    const updated = await saveChallengeSessionDraft({
      sessionId: parsed.data.sessionId,
      userId: user.id,
      stageProgress: parsed.data.stageProgress,
      stageDurations: parsed.data.stageDurations,
      answers: parsed.data.answers,
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Sesi challenge aktif tidak ditemukan atau bukan milik pengguna." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, session: updated });
  } catch (err) {
    console.error("[PATCH /api/challenges/session/draft] error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan progres sesi challenge." },
      { status: 500 }
    );
  }
}
