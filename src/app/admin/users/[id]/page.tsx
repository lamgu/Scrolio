import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getAdminUserDetail } from "@/lib/admin-db";
import { canAccessAdmin } from "@/lib/rbac";
import { AdminUserDetailClient } from "@/components/admin/AdminUserDetailClient";

export const dynamic = "force-dynamic";

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await getCurrentUser();
  if (!admin) {
    redirect("/login?next=/admin");
  }
  if (!canAccessAdmin(admin.role)) {
    redirect("/");
  }

  const { id } = await params;
  const detail = getAdminUserDetail(id);
  if (!detail) {
    notFound();
  }

  return <AdminUserDetailClient currentAdmin={admin} initialDetail={detail} />;
}
