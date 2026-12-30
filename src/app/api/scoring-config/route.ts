import { NextResponse } from "next/server";
import { getPublishedScoringConfig } from "@/lib/db";
import { getConfiguredAiProvider } from "@/lib/ai-assessment";

export const dynamic = "force-dynamic";

/**
 * Public/Learner read-only endpoint returning ONLY the currently published
 * Scoring Configuration (never exposes drafts).
 */
export async function GET() {
  try {
    const published = await getPublishedScoringConfig();
    const provider = getConfiguredAiProvider();

    return NextResponse.json(
      {
        published,
        aiCapabilities: {
          supportsAcousticArticulation: provider.supportsAcousticArticulation,
          evaluatesFacialExpression: false,
          evaluatesBodyLanguage: false,
        },
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    console.error("[GET /api/scoring-config] error:", err);
    return NextResponse.json(
      { error: "Gagal memuat konfigurasi penilaian." },
      { status: 500 }
    );
  }
}
