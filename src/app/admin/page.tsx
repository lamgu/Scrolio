import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getAdminStats, listCategories, listContents } from "@/lib/db";
import { getAdminOverviewData } from "@/lib/admin-db";
import { canAccessAdmin } from "@/lib/rbac";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";
import type { AdminSection } from "@/components/admin/AdminSidebar";
import { StatusAlertPage } from "@/components/shared/StatusAlertPage";

export const dynamic = "force-dynamic";

const VALID_SECTIONS: AdminSection[] = [
  "overview",
  "contents",
  "users",
  "activities",
  "evaluations",
  "audit-logs",
];

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string }>;
}) {
  // Server-side role verification (defense-in-depth alongside middleware.ts)
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/admin");
  }
  if (!canAccessAdmin(user.role)) {
    return <StatusAlertPage variant="403" />;
  }

  const resolvedParams = await searchParams;
  const rawSection = resolvedParams?.section || "overview";
  const initialSection: AdminSection = VALID_SECTIONS.includes(
    rawSection as AdminSection
  )
    ? (rawSection as AdminSection)
    : "overview";

  const stats = await getAdminStats();
  const overview = await getAdminOverviewData();
  const { items: contents } = await listContents({
    status: "all",
    limit: 100,
    offset: 0,
  });
  const categories = await listCategories();

  return (
    <AdminDashboardClient
      admin={user}
      initialSection={initialSection}
      initialStats={stats}
      initialOverview={overview}
      initialContents={contents}
      initialCategories={categories}
    />
  );
}
