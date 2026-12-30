import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { getAdminStats } from "@/lib/db";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  return NextResponse.json({ stats: await getAdminStats() });
}
