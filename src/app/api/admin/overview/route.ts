import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { getAdminOverviewData } from "@/lib/admin-db";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  return NextResponse.json({ overview: await getAdminOverviewData() });
}
