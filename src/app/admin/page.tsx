import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getAdminStats, listCategories, listContents } from "@/lib/db";
import { getAdminOverviewData } from "@/lib/admin-db";
import { canAccessAdmin } from "@/lib/rbac";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  // Server-side role verification (defense-in-depth alongside middleware.ts)
  const user = await getCurrentUser();
  if (!user) {
    redirect("/admin/login");
  }
  if (!canAccessAdmin(user.role)) {
    redirect("/admin/login?error=forbidden");
  }

  const stats = getAdminStats();
  const overview = getAdminOverviewData();
  const { items: contents } = listContents({ status: "all", limit: 100, offset: 0 });
  const categories = listCategories();

  return (
    <AdminDashboardClient
      admin={user}
      initialStats={stats}
      initialOverview={overview}
      initialContents={contents}
      initialCategories={categories}
    />
  );
}
