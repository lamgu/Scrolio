import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth";
import {
  createDailyQuestTemplate,
  getDailyQuestSettings,
  listAdminDailyQuestTemplates,
  reorderDailyQuestTemplates,
  updateDailyQuestSettings,
} from "@/lib/db";
import {
  dailyQuestSettingsSchema,
  dailyQuestTemplateInputSchema,
  getDailyPeriodInfo,
} from "@/lib/daily-quests";

export const dynamic = "force-dynamic";

const reorderSchema = z.object({
  orderedIds: z.array(z.string().trim().min(1)).min(1),
});

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const templates = await listAdminDailyQuestTemplates();
    const settings = await getDailyQuestSettings();
    const period = getDailyPeriodInfo(new Date(), settings.timezone);

    return NextResponse.json(
      { templates, settings, period },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[GET /api/admin/daily-quests] error:", err);
    return NextResponse.json(
      { error: "Gagal memuat konfigurasi Daily Quest." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = dailyQuestTemplateInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Data Daily Quest tidak valid.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const item = await createDailyQuestTemplate({
      ...parsed.data,
      adminUserId: auth.user.id,
    });

    return NextResponse.json(
      {
        ok: true,
        item,
        templates: await listAdminDailyQuestTemplates(),
      },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[POST /api/admin/daily-quests] error:", err);
    return NextResponse.json(
      { error: "Gagal membuat Daily Quest baru." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();

    // Support reordering templates
    if (Array.isArray(body?.orderedIds)) {
      const parsedOrder = reorderSchema.safeParse(body);
      if (!parsedOrder.success) {
        return NextResponse.json(
          { error: "Daftar urutan quest tidak valid." },
          { status: 400 }
        );
      }
      const templates = await reorderDailyQuestTemplates(parsedOrder.data.orderedIds);
      return NextResponse.json(
        { ok: true, templates },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    // Support updating reset timezone settings
    const parsedSettings = dailyQuestSettingsSchema.safeParse(body);
    if (!parsedSettings.success) {
      return NextResponse.json(
        {
          error:
            parsedSettings.error.issues[0]?.message ||
            "Pengaturan zona waktu Daily Quest tidak valid.",
        },
        { status: 400 }
      );
    }

    const settings = await updateDailyQuestSettings(parsedSettings.data);
    const period = getDailyPeriodInfo(new Date(), settings.timezone);
    return NextResponse.json(
      { ok: true, settings, period },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[PUT /api/admin/daily-quests] error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui pengaturan Daily Quest." },
      { status: 500 }
    );
  }
}
