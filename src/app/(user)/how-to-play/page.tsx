import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import {
  getDefaultDemoUser,
  getPublishedScoringConfig,
  getRankOverviewForUser,
} from "@/lib/db";
import { getConfiguredAiProvider } from "@/lib/ai-assessment";
import { HowToPlayClient } from "@/components/guide/HowToPlayClient";

export const dynamic = "force-dynamic";

export default async function HowToPlayPage() {
  const user = (await getCurrentUser()) || await getDefaultDemoUser();
  if (!user) {
    redirect("/login?next=/how-to-play");
  }

  // Strictly reads the SINGLE authoritative PUBLISHED Scoring Configuration
  // — exact same source used by AI Evaluation Engine (drafts are never exposed).
  const publishedConfig = await getPublishedScoringConfig();
  const provider = getConfiguredAiProvider();
  const rankOverview = await getRankOverviewForUser(user.id);

  return (
    <HowToPlayClient
      publishedConfig={publishedConfig}
      aiCapabilities={{
        provider: provider.provider,
        supportsAcousticArticulation: provider.supportsAcousticArticulation,
      }}
      userRankId={rankOverview.readiness.currentRank.id}
      userXpByMap={rankOverview.readiness.xpByMap}
    />
  );
}
