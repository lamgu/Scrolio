import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { listAdminUsers } from "@/lib/admin-db";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const sp = request.nextUrl.searchParams;
  const page = Math.max(Number(sp.get("page") || 1), 1);
  const limit = Math.min(Math.max(Number(sp.get("limit") || 10), 1), 100);

  const result = await listAdminUsers({
    search: sp.get("q") || undefined,
    skillLevel: sp.get("skill_level") || undefined,
    status: sp.get("status") || undefined,
    activity: sp.get("activity") || undefined,
    dateFrom: sp.get("date_from") || undefined,
    dateTo: sp.get("date_to") || undefined,
    page,
    limit,
  });

  return NextResponse.json({
    items: result.items,
    total: result.total,
    page,
    limit,
  });
}
