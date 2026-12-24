import { getCurrentUser } from "@/lib/auth";
import { getUserQuests } from "@/lib/db";
import { UserShell } from "@/components/user/UserShell";
import type { PublicUser } from "@/lib/types";

export const dynamic = "force-dynamic";

const GUEST_USER: PublicUser = {
  id: "guest",
  username: "tamu",
  display_name: "Tamu",
  email: "",
  avatar_url: "/images/scrolio-mascot.png",
  role: "user",
  skill_level: "Beginner",
  total_xp: 0,
  current_streak: 0,
};

export default async function UserLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sessionUser = await getCurrentUser();
  const activeUser = sessionUser || GUEST_USER;
  const quests = sessionUser ? getUserQuests(sessionUser.id) : [];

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
