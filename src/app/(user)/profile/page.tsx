import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import {
  getUserProgressSnapshot,
  getUserStreakState,
  listUserChallengeHistory,
} from "@/lib/db";
import { UserProfileClient } from "@/components/user/UserProfileClient";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/profile");
  }

  const progress = await getUserProgressSnapshot(user.id);
  const streak = await getUserStreakState(user.id);
  const challengeHistory = await listUserChallengeHistory(user.id, 20);

  return (
    <UserProfileClient
      user={user}
      xpByMap={progress.xpByMap}
      currentStreak={streak.currentStreak}
      challengeHistory={challengeHistory}
    />
  );
}
