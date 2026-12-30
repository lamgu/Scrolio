import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { getEnergyConfig, updateEnergyConfig } from "@/lib/db";
import { energyConfigSchema } from "@/lib/energy";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  return NextResponse.json({ config: await getEnergyConfig() });
}

export async function PUT(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = energyConfigSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Pengaturan energi tidak valid.",
        },
        { status: 400 }
      );
    }

    if (parsed.data.challengeCost > parsed.data.maxEnergy) {
      return NextResponse.json(
        { error: "Biaya energi per challenge tidak boleh melebihi Maximum Energy." },
        { status: 400 }
      );
    }

    const saved = await updateEnergyConfig(parsed.data);
    return NextResponse.json({ config: saved });
  } catch (err) {
    console.error("[PUT /api/admin/energy-config] error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan pengaturan energi." },
      { status: 500 }
    );
  }
}
