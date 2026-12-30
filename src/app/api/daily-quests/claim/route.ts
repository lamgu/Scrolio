import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { claimDailyQuestReward } from "@/lib/db";

export const dynamic = "force-dynamic";

const claimSchema = z.object({
  questId: z.string().trim().min(1),
  periodKey: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Login diperlukan untuk mengklaim reward Daily Quest." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const parsed = claimSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Permintaan klaim quest tidak valid." },
        { status: 400 }
      );
    }

    const result = await claimDailyQuestReward({
      userId: user.id,
      questId: parsed.data.questId,
      periodKey: parsed.data.periodKey,
    });

    if (!result.ok) {
      const status =
        result.code === "ALREADY_CLAIMED"
          ? 409
          : result.code === "NOT_COMPLETED"
          ? 400
          : 404;
      return NextResponse.json(result, {
        status,
        headers: { "Cache-Control": "no-store" },
      });
    }

    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("[POST /api/daily-quests/claim] error:", err);
    return NextResponse.json(
      { error: "Gagal mengklaim reward Daily Quest." },
      { status: 500 }
    );
  }
}
