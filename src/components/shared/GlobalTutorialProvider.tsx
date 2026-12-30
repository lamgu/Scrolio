import { getCurrentUser } from "@/lib/auth";
import { getUserTutorialState, listContents } from "@/lib/db";
import { InteractiveTutorialOverlay } from "@/components/user/InteractiveTutorialOverlay";

export async function GlobalTutorialProvider() {
  const user = await getCurrentUser();
  if (!user || user.role !== "user" || !user.onboarding_completed) {
    return null;
  }

  const initialTutorial = await getUserTutorialState(user.id);
  const { items } = await listContents({
    status: "published",
    adminAuthoredOnly: true,
    limit: 1,
    offset: 0,
  });
  const sampleChallengeId = items[0]?.id ?? null;

  return (
    <InteractiveTutorialOverlay
      userRole={user.role}
      isAuthenticated
      onboardingCompleted={user.onboarding_completed}
      initialTutorial={initialTutorial}
      sampleChallengeId={sampleChallengeId}
    />
  );
}
