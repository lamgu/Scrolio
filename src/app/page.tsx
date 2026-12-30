import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { getUserProgressSnapshot, listContents } from "@/lib/db";
import { canAccessAdmin } from "@/lib/rbac";
import { UserShellServer } from "@/components/user/UserShellServer";
import { DiscoverFeed } from "@/components/user/DiscoverFeed";
import { resolveMascotAvatar } from "@/components/shared/ScrolioMascot";
import { LandingPage } from "@/components/landing/LandingPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Scrolio — Think Sharper. Speak Better. Grow Further.",
  description:
    "Platform pembelajaran Critical Thinking dan Public Speaking yang interaktif, terarah, dan berkelanjutan bersama Scrolio.",
};

export default async function RootPage() {
  const sessionUser = await getCurrentUser();

  if (!sessionUser) {
    return <LandingPage />;
  }

  const snapshot = await getUserProgressSnapshot(sessionUser.id);
  const { items, total } = await listContents({
    status: "published",
    adminAuthoredOnly: true,
    limit: 3,
    offset: 0,
  });

  return (
    <UserShellServer sessionUser={sessionUser}>
      <DiscoverFeed
        initialContents={items}
        initialTotal={total}
        profileAvatar={resolveMascotAvatar(sessionUser.avatar_url)}
        xpByMap={snapshot.xpByMap}
        canAccessAdminDashboard={canAccessAdmin(sessionUser.role)}
      />
    </UserShellServer>
  );
}
