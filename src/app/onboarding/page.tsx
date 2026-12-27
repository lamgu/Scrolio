import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { OnboardingClient } from "@/components/onboarding/OnboardingClient";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/onboarding");
  }

  if (user.onboarding_completed) {
    redirect("/");
  }

  return (
    <OnboardingClient
      initialNickname={user.display_name}
      initialLanguage={user.preferred_language || "id"}
    />
  );
}
