import { getCurrentUser } from "@/lib/auth";
import { getDefaultDemoUser, getUserQuests } from "@/lib/db";
import { UserShell } from "@/components/user/UserShell";
import type { PublicUser } from "@/lib/types";

export const dynamic = "force-dynamic";

const FALLBACK_USER: PublicUser = {
  id: "guest",
  username: "maya.lin",
  display_name: "Maya Lin",
  email: "maya@scrolio.app",
  avatar_url: "/images/scrolio-mascot.png",
  role: "user",
  skill_level: "Intermediate",
  total_xp: 1420,
  current_streak: 5,
};

export default async function UserLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sessionUser = await getCurrentUser();
  const demoUser = sessionUser ? null : getDefaultDemoUser();
  const activeUser = sessionUser || demoUser || FALLBACK_USER;
  const quests = getUserQuests(activeUser.id);

  return (
    <UserShell
      user={activeUser}
      isAuthenticated={Boolean(sessionUser)}
      quests={quests}
    >
      {children}
    </UserShell>
  );
}
