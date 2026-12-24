import { getCurrentUser } from "@/lib/auth";
import { getUserProgressSnapshot, listContents } from "@/lib/db";
import { canAccessAdmin } from "@/lib/rbac";
import { DiscoverFeed } from "@/components/user/DiscoverFeed";
import { resolveMascotAvatar } from "@/components/shared/ScrolioMascot";

export const dynamic = "force-dynamic";

export default async function DiscoverPage() {
  const sessionUser = await getCurrentUser();
  const snapshot = sessionUser ? getUserProgressSnapshot(sessionUser.id) : null;

  // Strictly load ONLY admin-authored & admin-sorted published contents, capped at 3 initially for fast rendering
  const { items, total } = listContents({
    status: "published",
    adminAuthoredOnly: true,
    limit: 3,
    offset: 0,
  });

  return (
    <DiscoverFeed
      initialContents={items}
      initialTotal={total}
      profileAvatar={resolveMascotAvatar(sessionUser?.avatar_url)}
      xpByMap={snapshot?.xpByMap}
      canAccessAdminDashboard={Boolean(sessionUser && canAccessAdmin(sessionUser.role))}
    />
  );
}
