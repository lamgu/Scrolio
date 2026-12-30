import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { abandonChallengeSession } from "@/lib/db";

export const dynamic = "force-dynamic";

const abandonSchema = z.object({
  sessionId: z.string().trim().min(1),
});

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Autentikasi diperlukan." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const parsed = abandonSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "ID sesi tidak valid." },
        { status: 400 }
      );
    }

    const abandoned = await abandonChallengeSession(
      parsed.data.sessionId,
      user.id
    );

    return NextResponse.json(
      { ok: true, abandoned },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[POST /api/challenges/session/abandon] error:", err);
    return NextResponse.json(
      { error: "Gagal mengakhiri sesi tantangan." },
      { status: 500 }
    );
  }
}
