import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  getAdminScoringConfigState,
  publishScoringConfig,
  saveScoringConfigDraft,
} from "@/lib/db";
import {
  scoringConfigDraftSchema,
  scoringConfigPublishSchema,
} from "@/lib/scoring-config";
import { getConfiguredAiProvider } from "@/lib/ai-assessment";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const state = await getAdminScoringConfigState();
    const provider = getConfiguredAiProvider();

    return NextResponse.json(
      {
        ...state,
        aiCapabilities: {
          provider: provider.provider,
          model: provider.model,
          supportsAcousticArticulation: provider.supportsAcousticArticulation,
        },
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    console.error("[GET /api/admin/scoring-config] error:", err);
    return NextResponse.json(
      { error: "Gagal memuat Scoring Configuration." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const admin = auth.user;

  try {
    const body = await request.json();
    const action = body?.action === "publish" ? "publish" : "draft";
    const notes = typeof body?.notes === "string" ? body.notes.trim().slice(0, 240) : "";

    if (action === "publish") {
      const parsed = scoringConfigPublishSchema.safeParse(body?.config);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error:
              parsed.error.issues[0]?.message ||
              "Konfigurasi penilaian tidak valid. Pastikan total bobot setiap kategori tepat 100%.",
            issues: parsed.error.issues,
          },
          { status: 400 }
        );
      }

      const published = await publishScoringConfig({
        config: parsed.data,
        notes,
        adminUserId: admin.id,
      });

      return NextResponse.json(
        {
          ok: true,
          action: "publish",
          published,
          state: await getAdminScoringConfigState(),
        },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    const parsedDraft = scoringConfigDraftSchema.safeParse(body?.config);
    if (!parsedDraft.success) {
      return NextResponse.json(
        {
          error:
            parsedDraft.error.issues[0]?.message ||
            "Format draft Scoring Configuration tidak valid.",
          issues: parsedDraft.error.issues,
        },
        { status: 400 }
      );
    }

    const draft = await saveScoringConfigDraft({
      config: parsedDraft.data,
      notes,
      adminUserId: admin.id,
    });

    return NextResponse.json(
      {
        ok: true,
        action: "draft",
        draft,
        state: await getAdminScoringConfigState(),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[PUT /api/admin/scoring-config] error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan Scoring Configuration." },
      { status: 500 }
    );
  }
}
