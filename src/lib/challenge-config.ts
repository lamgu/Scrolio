export type ChallengeUserLevel =
  | "Beginner"
  | "Developing"
  | "Intermediate"
  | "Advanced"
  | "Expert";

export interface StageDurations {
  understanding: number;
  analyzing: number;
  speaking: number;
  total: number;
}

export const CHALLENGE_DURATION_BY_LEVEL: Record<
  ChallengeUserLevel,
  StageDurations
> = {
  Beginner: { understanding: 2, analyzing: 2, speaking: 1, total: 5 },
  Developing: { understanding: 2, analyzing: 3, speaking: 2, total: 7 },
  Intermediate: { understanding: 3, analyzing: 4, speaking: 3, total: 10 },
  Advanced: { understanding: 3, analyzing: 5, speaking: 4, total: 12 },
  Expert: { understanding: 4, analyzing: 5, speaking: 6, total: 15 },
};

export const CHALLENGE_LEVELS: ChallengeUserLevel[] = [
  "Beginner",
  "Developing",
  "Intermediate",
  "Advanced",
  "Expert",
];

export const DEFAULT_CHALLENGE_LEVEL: ChallengeUserLevel = "Intermediate";

/**
 * Returns only the user's current level and levels below it (ordered highest to lowest).
 */
export function getSelectableLevels(
  userLevel: ChallengeUserLevel
): ChallengeUserLevel[] {
  const maxIdx = CHALLENGE_LEVELS.indexOf(userLevel);
  if (maxIdx < 0) return [DEFAULT_CHALLENGE_LEVEL];
  return CHALLENGE_LEVELS.slice(0, maxIdx + 1).reverse();
}

export interface ChallengeQuestionDef {
  id: string;
  prompt: string;
  placeholder: string;
}

export const STAGE_1_CONFIG = {
  step: 1 as const,
  title: "Understanding Problems",
  infoTooltip:
    "Pahami inti persoalan dari konten yang kamu pilih sebelum menganalisisnya lebih jauh.",
  questions: [
    {
      id: "s1_q1",
      prompt: "Apa masalah utama dalam postingan tersebut?",
      placeholder: "I think the main problem is...",
    },
    {
      id: "s1_q2",
      prompt: "Mengapa masalah pada postingan tersebut terjadi dan siapa yang terdampak?",
      placeholder: "I think this problem happens because...",
    },
  ] satisfies ChallengeQuestionDef[],
};

export const STAGE_2_CONFIG = {
  step: 2 as const,
  title: "Analyzing Perspectives",
  infoTooltip:
    "Lihat isu dari beberapa sudut pandang, pertimbangkan alasannya, lalu bentuk pendapatmu sendiri.",
  questions: [
    {
      id: "s2_q1",
      prompt: "Bagaimana sudut pandang lain menanggapi postingan tersebut?",
      placeholder: "From another perspective...",
    },
    {
      id: "s2_q2",
      prompt: "Bagaimana pendapatmu sendiri terhadap postingan tersebut dan apa alasannya?",
      placeholder: "In my opinion...",
    },
  ] satisfies ChallengeQuestionDef[],
};

export const STAGE_3_CONFIG = {
  step: 3 as const,
  title: "Speaking",
  infoTooltip:
    "Sampaikan pemahamanmu, perspektif yang dipertimbangkan, serta pendapatmu sendiri secara lisan di depan kamera.",
};

export interface ChallengeAnswers {
  stage1Q1: string;
  stage1Q2: string;
  stage2Q1: string;
  stage2Q2: string;
}

export interface ChallengeRecordingData {
  mediaUrl: string | null;
  blob?: Blob | null;
  mimeType: string;
  /** Pure audio-only blob optimized for Speech-to-Text (Groq Whisper / Gemini) */
  audioBlob?: Blob | null;
  audioMimeType?: string;
  voiceDetected?: boolean;
  selectedMicLabel?: string;
  hasVideo: boolean;
  durationSeconds: number;
  isMock: boolean;
}
