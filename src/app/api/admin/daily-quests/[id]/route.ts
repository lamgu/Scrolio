import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  deleteDailyQuestTemplate,
  listAdminDailyQuestTemplates,
  updateDailyQuestTemplate,
} from "@/lib/db";
import { dailyQuestTemplatePatchSchema } from "@/lib/daily-quests";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = dailyQuestTemplatePatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Perubahan Daily Quest tidak valid.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const updated = await updateDailyQuestTemplate(id, parsed.data);
    if (!updated) {
      return NextResponse.json(
        { error: "Daily Quest tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        item: updated,
        templates: await listAdminDailyQuestTemplates(),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[PATCH /api/admin/daily-quests/[id]] error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui Daily Quest." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const ok = await deleteDailyQuestTemplate(id);
    if (!ok) {
      return NextResponse.json(
        { error: "Daily Quest tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { ok: true, templates: await listAdminDailyQuestTemplates() },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[DELETE /api/admin/daily-quests/[id]] error:", err);
    return NextResponse.json(
      { error: "Gagal menghapus Daily Quest." },
      { status: 500 }
    );
  }
}
