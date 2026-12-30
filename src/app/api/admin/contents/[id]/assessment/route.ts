import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  getContentAssessmentConfig,
  getContentById,
  saveContentAssessmentConfig,
} from "@/lib/db";
import { contentAssessmentConfigSchema } from "@/lib/assessment-config";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const item = await getContentById(id, false);
  if (!item) {
    return NextResponse.json(
      { error: "Konten tidak ditemukan." },
      { status: 404 }
    );
  }

  const config = await getContentAssessmentConfig(id);
  return NextResponse.json({ config });
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const item = await getContentById(id, false);
    if (!item) {
      return NextResponse.json(
        { error: "Konten tidak ditemukan." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const parsed = contentAssessmentConfigSchema.safeParse(body?.config ?? body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Konfigurasi penilaian AI tidak valid.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const saved = await saveContentAssessmentConfig(id, parsed.data, auth.user.id);
    return NextResponse.json({ config: saved });
  } catch (err) {
    console.error("[PUT /api/admin/contents/[id]/assessment] error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan konfigurasi penilaian AI." },
      { status: 500 }
    );
  }
}
