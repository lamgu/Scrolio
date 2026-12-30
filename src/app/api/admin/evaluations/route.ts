import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { listAdminEvaluations } from "@/lib/admin-db";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const sp = request.nextUrl.searchParams;
  const page = Math.max(Number(sp.get("page") || 1), 1);
  const limit = Math.min(Math.max(Number(sp.get("limit") || 12), 1), 100);

  const result = await listAdminEvaluations({
    search: sp.get("q") || undefined,
    competency: sp.get("competency") || undefined,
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
