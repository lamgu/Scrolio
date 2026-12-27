import { CHALLENGE_LEVELS, type ChallengeUserLevel } from "./challenge-config";
import type { LearningMapId } from "./progression";

export interface ChallengeSubmissionInput {
  userLevel: ChallengeUserLevel;
  selectedLevel: ChallengeUserLevel;
  answers: {
    stage1Q1: string;
    stage1Q2: string;
    stage2Q1: string;
    stage2Q2: string;
  };
  recordingDurationSec: number;
  stageDurations: {
    stage1Sec: number;
    stage2Sec: number;
    stage3Sec: number;
  };
  /**
   * Optional real AI assessment payload for future integration.
   * When provided by the upcoming AI Assessment service, these scores are used directly.
   */
  aiAssessment?: {
    understandingScore: number;
    analyzingScore: number;
    speakingScore: number;
    providerModel?: string;
  };
}

export interface ChallengeEvaluationResult {
  scores: Record<LearningMapId, number>;
  xpRewards: Record<LearningMapId, number>;
  isAiEvaluated: boolean;
  evaluationSource: "ai_assessment" | "provisional_completion";
  levelMultiplier: number;
}

export interface ChallengeEvaluationProvider {
  evaluate(input: ChallengeSubmissionInput): ChallengeEvaluationResult;
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Linear scaling factor when a learner chooses a challenge level below their current level.
 * Matches product rule: selecting a lower level earns proportionally lower score & XP.
 */
export function computeLevelMultiplier(
  userLevel: ChallengeUserLevel,
  selectedLevel: ChallengeUserLevel
): number {
  const userIdx = CHALLENGE_LEVELS.indexOf(userLevel);
  const selectedIdx = CHALLENGE_LEVELS.indexOf(selectedLevel);
  if (userIdx <= 0 || selectedIdx < 0 || selectedIdx >= userIdx) {
    return 1;
  }
  const drop = userIdx - selectedIdx;
  return Math.max(0.55, 1 - drop * 0.15);
}

/**
 * Evaluates text completeness deterministically without pretending to be AI grading.
 * Counts meaningful word effort across two questions for provisional completion tracking.
 */
function computeProvisionalTextScore(q1: string, q2: string): number {
  const words1 = q1.trim().split(/\s+/).filter(Boolean).length;
  const words2 = q2.trim().split(/\s+/).filter(Boolean).length;
  const totalWords = words1 + words2;
  const bothAnswered = words1 >= 3 && words2 >= 3;

  // Transparent deterministic baseline: 72 base + effort bonus up to 92
  const effortBonus = Math.min(16, Math.round(totalWords * 0.45));
  const completenessBonus = bothAnswered ? 4 : 0;
  return clampScore(72 + effortBonus + completenessBonus);
}

/**
 * Evaluates speaking effort deterministically from actual recording / stage duration.
 */
function computeProvisionalSpeakingScore(
  recordingSec: number,
  stage3Sec: number
): number {
  const activeSec = Math.max(recordingSec, stage3Sec);
  const durationBonus = Math.min(18, Math.round(activeSec * 0.35));
  return clampScore(74 + durationBonus);
}

/**
 * Default adapter while AI Assessment is pending integration.
 * Uses real AI scores if passed; otherwise calculates honest provisional completion XP
 * (`XP Reward = Learning Map Score`) without fabricating AI feedback.
 */
export const challengeEvaluationService: ChallengeEvaluationProvider = {
  evaluate(input: ChallengeSubmissionInput): ChallengeEvaluationResult {
    const multiplier = computeLevelMultiplier(
      input.userLevel,
      input.selectedLevel
    );

    if (input.aiAssessment) {
      const understanding = clampScore(
        input.aiAssessment.understandingScore * multiplier
      );
      const analyzing = clampScore(
        input.aiAssessment.analyzingScore * multiplier
      );
      const speaking = clampScore(
        input.aiAssessment.speakingScore * multiplier
      );

      return {
        scores: {
          "understanding-problems": understanding,
          "analyzing-perspectives": analyzing,
          speaking,
        },
        xpRewards: {
          "understanding-problems": understanding,
          "analyzing-perspectives": analyzing,
          speaking,
        },
        isAiEvaluated: true,
        evaluationSource: "ai_assessment",
        levelMultiplier: multiplier,
      };
    }

    const understanding = clampScore(
      computeProvisionalTextScore(
        input.answers.stage1Q1,
        input.answers.stage1Q2
      ) * multiplier
    );
    const analyzing = clampScore(
      computeProvisionalTextScore(
        input.answers.stage2Q1,
        input.answers.stage2Q2
      ) * multiplier
    );
    const speaking = clampScore(
      computeProvisionalSpeakingScore(
        input.recordingDurationSec,
        input.stageDurations.stage3Sec
      ) * multiplier
    );

    return {
      scores: {
        "understanding-problems": understanding,
        "analyzing-perspectives": analyzing,
        speaking,
      },
      xpRewards: {
        "understanding-problems": understanding,
        "analyzing-perspectives": analyzing,
        speaking,
      },
      isAiEvaluated: false,
      evaluationSource: "provisional_completion",
      levelMultiplier: multiplier,
    };
  },
};
