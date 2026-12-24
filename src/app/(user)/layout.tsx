import { getCurrentUser } from "@/lib/auth";
import {
  getDefaultDemoUser,
  getUserEnergyState,
  getUserQuests,
} from "@/lib/db";
import { UserShell } from "@/components/user/UserShell";
import { resolveMascotAvatar } from "@/components/shared/ScrolioMascot";
import type { PublicUser } from "@/lib/types";

export const dynamic = "force-dynamic";

const FALLBACK_USER: PublicUser = {
  id: "guest",
  username: "maya.lin",
  display_name: "Maya Lin",
  email: "maya@scrolio.app",
  avatar_url: "/images/Jupi.svg",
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
  const rawUser = sessionUser || demoUser || FALLBACK_USER;
  const activeUser: PublicUser = {
    ...rawUser,
    avatar_url: resolveMascotAvatar(rawUser.avatar_url),
  };
  const quests = getUserQuests(activeUser.id);
  const energy = getUserEnergyState(activeUser.id);

  return (
    <UserShell
      user={activeUser}
      isAuthenticated={Boolean(sessionUser)}
      quests={quests}
      energy={energy}
    >
      {children}
    </UserShell>
  );
}
