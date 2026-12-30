import { redirect } from "next/navigation";
import {
  getUserDailyQuestsForPeriod,
  getUserEnergyState,
  getUserStreakState,
} from "@/lib/db";
import { UserShell } from "@/components/user/UserShell";
import { resolveMascotAvatar } from "@/components/shared/ScrolioMascot";
import { DEFAULT_ENERGY_CONFIG, type UserEnergyState } from "@/lib/energy";
import { buildGuestStreakState } from "@/lib/streak";
import type { PublicUser } from "@/lib/types";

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
  preferred_language: "id",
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

interface UserShellServerProps {
  sessionUser: PublicUser | null;
  children: React.ReactNode;
}

export async function UserShellServer({ sessionUser, children }: UserShellServerProps) {
  if (sessionUser && !sessionUser.onboarding_completed) {
    redirect("/onboarding");
  }

  const rawUser = sessionUser || GUEST_USER;
  const activeUser: PublicUser = {
    ...rawUser,
    avatar_url: resolveMascotAvatar(rawUser.avatar_url),
  };

  const dailyQuests = await getUserDailyQuestsForPeriod(sessionUser?.id || "guest");
  const energy = sessionUser
    ? await getUserEnergyState(sessionUser.id)
    : buildGuestEnergyState();
  const streak = sessionUser
    ? await getUserStreakState(sessionUser.id)
    : buildGuestStreakState();

  return (
    <UserShell
      user={{ ...activeUser, current_streak: streak.currentStreak }}
      isAuthenticated={Boolean(sessionUser)}
      dailyQuests={dailyQuests}
      energy={energy}
      streak={streak}
    >
      {children}
    </UserShell>
  );
}
