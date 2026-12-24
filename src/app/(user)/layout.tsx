import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getUserEnergyState, getUserQuests } from "@/lib/db";
import { UserShell } from "@/components/user/UserShell";
import { resolveMascotAvatar } from "@/components/shared/ScrolioMascot";
import { DEFAULT_ENERGY_CONFIG, type UserEnergyState } from "@/lib/energy";
import type { PublicUser } from "@/lib/types";

export const dynamic = "force-dynamic";

const GUEST_USER: PublicUser = {
  id: "guest",
  username: "tamu",
  display_name: "Tamu",
  email: "",
  avatar_url: "/images/Jupi.svg",
  role: "user",
  skill_level: "Beginner",
  total_xp: 0,
  current_streak: 0,
  onboarding_completed: true,
};

function buildGuestEnergyState(): UserEnergyState {
  const now = new Date().toISOString();
  return {
    userId: "guest",
    currentEnergy: DEFAULT_ENERGY_CONFIG.maxEnergy,
    maxEnergy: DEFAULT_ENERGY_CONFIG.maxEnergy,
    challengeCost: DEFAULT_ENERGY_CONFIG.challengeCost,
    recoveryIntervalMinutes: DEFAULT_ENERGY_CONFIG.recoveryIntervalMinutes,
    lastRecoveryAt: now,
    nextRecoveryAt: null,
    secondsUntilNextRecovery: 0,
    serverTime: now,
  };
}

export default async function UserLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sessionUser = await getCurrentUser();
  if (sessionUser && !sessionUser.onboarding_completed) {
    redirect("/onboarding");
  }
  const rawUser = sessionUser || GUEST_USER;
  const activeUser: PublicUser = {
    ...rawUser,
    avatar_url: resolveMascotAvatar(rawUser.avatar_url),
  };
  const quests = sessionUser ? getUserQuests(sessionUser.id) : [];
  const energy = sessionUser
    ? getUserEnergyState(sessionUser.id)
    : buildGuestEnergyState();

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
