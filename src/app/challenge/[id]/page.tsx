import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import {
  getActiveChallengeSession,
  getContentAssessmentConfig,
  getContentById,
  getUserEnergyState,
  getUserLatestCompletedChallengeSummary,
  getUserProgressSnapshot,
} from "@/lib/db";
import {
  CHALLENGE_LEVELS,
  DEFAULT_CHALLENGE_LEVEL,
  type ChallengeUserLevel,
} from "@/lib/challenge-config";
import { LEARNING_MAP_IDS, type LearningMapId } from "@/lib/progression";
import { ChallengeReadyClient } from "@/components/challenge/ChallengeReadyClient";

export const dynamic = "force-dynamic";

function resolveUserLevel(raw?: string): ChallengeUserLevel {
  if (raw && (CHALLENGE_LEVELS as string[]).includes(raw)) {
    return raw as ChallengeUserLevel;
  }
  return DEFAULT_CHALLENGE_LEVEL;
}

export default async function ChallengePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    map?: string;
    node?: string;
    tutorial?: string;
    resume?: string;
  }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/challenge/${id}`)}`);
  }

  const content = await getContentById(id, true);

  if (!content) {
    notFound();
  }

  const tutorialMode = query.tutorial === "1";
  const userId = user.id;
  const snapshot = await getUserProgressSnapshot(userId);
  const initialLevel = resolveUserLevel(
    snapshot?.currentLevel || user.skill_level
  );
  const initialEnergy = await getUserEnergyState(userId);

  const mapId =
    query.map && (LEARNING_MAP_IDS as string[]).includes(query.map)
      ? (query.map as LearningMapId)
      : undefined;
  const nodeId = query.node ? String(query.node).slice(0, 60) : undefined;

  const activeSession = tutorialMode
    ? null
    : await getActiveChallengeSession(userId, content.id, nodeId);
  const previousCompletion = tutorialMode
    ? null
    : await getUserLatestCompletedChallengeSummary(userId, content.id);
  const assessmentConfig = await getContentAssessmentConfig(content.id);
  const autoResume = query.resume === "1" && Boolean(activeSession);

  return (
    <ChallengeReadyClient
      content={content}
      initialLevel={initialLevel}
      initialEnergy={initialEnergy}
      initialSession={activeSession}
      previousCompletion={previousCompletion}
      autoResume={autoResume}
      assessmentConfig={assessmentConfig}
      mapId={mapId}
      nodeId={nodeId}
      tutorialMode={tutorialMode}
    />
  );
}
