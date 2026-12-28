import { z } from "zod";

export type UserRole = "user" | "admin" | "super_admin";
export type DifficultyLevel = "Beginner" | "Intermediate" | "Advanced";
export type MainUserLevel =
  | "Beginner"
  | "Developing"
  | "Intermediate"
  | "Advanced"
  | "Expert";
export type ContentStatus = "draft" | "published";

export type DiscoverySource =
  | "Social Media"
  | "Friends or Family"
  | "School or University"
  | "Teacher or Lecturer"
  | "Search Engine"
  | "Online Community"
  | "Advertisement"
  | "Other";

export type AppLanguage = "id" | "en";

export type SocialMediaPlatform =
  | "Instagram"
  | "TikTok"
  | "Twitter"
  | "Threads";

export type SocialMediaDuration =
  | "< 1 hour"
  | "1 - 2 hours"
  | "3 - 4 hours"
  | "> 4 hours";

export type UserGender = "male" | "female" | "other";

export interface PublicUser {
  id: string;
  username: string;
  display_name: string;
  email: string;
  avatar_url: string;
  role: UserRole;
  skill_level: MainUserLevel;
  total_xp: number;
  current_streak: number;
  onboarding_completed: boolean;
  preferred_language: AppLanguage;
  gender?: UserGender | null;
  birth_year?: number | null;
  email_verified?: boolean;
  favorite_social_media?: SocialMediaPlatform[];
  daily_social_media_duration?: SocialMediaDuration | null;
  discovery_source?: DiscoverySource | null;
  is_active?: boolean;
  created_at?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  created_at: string;
}

export interface SelectedComment {
  author: string;
  text: string;
  perspective?: string;
}

export interface ContentItem {
  id: string;
  title: string;
  instagram_url: string;
  thumbnail_url: string;
  creator_name: string;
  category_id: string;
  category_name: string;
  category_slug: string;
  difficulty: DifficultyLevel;
  context: string;
  selected_comments: SelectedComment[];
  challenge_questions: string[];
  xp_reward: number;
  sort_order: number;
  created_by: string;
  created_by_name?: string;
  status: ContentStatus;
  created_at: string;
  updated_at: string;
}

export interface DailyQuestItem {
  id: string;
  title: string;
  progress: number;
  target: number;
  xp_reward: number;
  accent: "indigo" | "mint" | "yellow" | "coral";
  completed: boolean;
}

export interface AdminStats {
  totalContent: number;
  publishedContent: number;
  draftContent: number;
  totalCategories: number;
}

export const selectedCommentSchema = z.object({
  author: z.string().trim().min(1, "Nama komentator wajib diisi").max(80),
  text: z.string().trim().min(1, "Isi komentar wajib diisi").max(500),
  perspective: z.string().trim().max(60).optional(),
});

export const contentInputSchema = z.object({
  title: z.string().trim().min(3, "Judul konten minimal 3 karakter").max(160),
  instagram_url: z
    .string()
    .trim()
    .url("Masukkan URL Instagram yang valid")
    .refine(
      (url) =>
        /^https?:\/\/(www\.)?instagram\.com\/(([a-zA-Z0-9._]+\/)?(p|reel|reels|tv)\/[a-zA-Z0-9_-]+)/i.test(
          url
        ),
      "URL harus berupa link postingan, reel, atau TV Instagram yang valid (contoh: https://www.instagram.com/p/SHORTCODE/)"
    ),
  thumbnail_url: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine(
      (val) => val === "" || val.startsWith("/") || /^https?:\/\//i.test(val),
      "URL thumbnail harus diawali http://, https://, atau path lokal /"
    ),
  creator_name: z.string().trim().min(2, "Nama creator wajib diisi").max(80),
  category_id: z.string().trim().min(1, "Kategori wajib dipilih"),
  difficulty: z.enum(["Beginner", "Intermediate", "Advanced"]),
  context: z.string().trim().min(10, "Konteks singkat minimal 10 karakter").max(1200),
  selected_comments: z.array(selectedCommentSchema).optional().default([]),
  challenge_questions: z
    .array(z.string().trim().min(1).max(300))
    .optional()
    .default([]),
  xp_reward: z.coerce.number().int().min(10).max(500).optional().default(100),
  sort_order: z.coerce.number().int().min(1).max(9999).optional(),
  status: z.enum(["draft", "published"]).default("draft"),
});

export const contentPatchSchema = contentInputSchema.partial();

export const reorderContentsSchema = z.object({
  orderedIds: z.array(z.string().trim().min(1)).min(1),
});

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2, "Nama kategori minimal 2 karakter").max(60),
  description: z.string().trim().max(240).optional().default(""),
});

export const skillLevelSchema = z.enum([
  "Beginner",
  "Developing",
  "Intermediate",
  "Advanced",
  "Expert",
]);

export const appLanguageSchema = z.enum(["id", "en"]);

export const socialMediaPlatformSchema = z.enum([
  "Instagram",
  "TikTok",
  "Twitter",
  "Threads",
]);

export const socialMediaDurationSchema = z.enum([
  "< 1 hour",
  "1 - 2 hours",
  "3 - 4 hours",
  "> 4 hours",
]);

export const profileUpdateSchema = z
  .object({
    display_name: z
      .string()
      .trim()
      .min(2, "Nama tampilan minimal 2 karakter")
      .max(60, "Nama tampilan maksimal 60 karakter")
      .optional(),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, "Username minimal 3 karakter")
      .max(24, "Username maksimal 24 karakter")
      .regex(
        /^[a-z0-9._-]+$/,
        "Username hanya boleh berisi huruf kecil, angka, titik, garis bawah, atau tanda hubung"
      )
      .optional(),
    avatar_url: z
      .string()
      .trim()
      .refine(
        (val) => val.startsWith("/images/") || /^https?:\/\//i.test(val),
        "URL avatar tidak valid"
      )
      .optional(),
    skill_level: skillLevelSchema.optional(),
    preferred_language: appLanguageSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diperbarui",
  });

export const discoverySourceSchema = z.enum([
  "Social Media",
  "Friends or Family",
  "School or University",
  "Teacher or Lecturer",
  "Search Engine",
  "Online Community",
  "Advertisement",
  "Other",
]);

export const onboardingUpdateSchema = z.object({
  completed: z.boolean(),
  display_name: z
    .string()
    .trim()
    .min(2, "Nama panggilan minimal 2 karakter")
    .max(60, "Nama panggilan maksimal 60 karakter")
    .optional(),
  preferred_language: appLanguageSchema.optional(),
  favorite_social_media: z.array(socialMediaPlatformSchema).max(4).optional(),
  daily_social_media_duration: socialMediaDurationSchema.optional(),
  skill_level: skillLevelSchema.optional(),
  discovery_source: discoverySourceSchema.optional(),
});

export const loginInputSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi")
    .email("Format email tidak valid")
    .transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Password wajib diisi"),
});

export const userGenderSchema = z.enum(["male", "female", "other"]);

export const birthYearSchema = z.coerce
  .number()
  .int("Tahun kelahiran harus berupa angka bulat")
  .min(1940, "Tahun kelahiran minimal 1940")
  .max(new Date().getFullYear() - 6, "Tahun kelahiran tidak valid");

export const registerInputSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(2, "Nama tampilan minimal 2 karakter")
    .max(60, "Nama tampilan maksimal 60 karakter")
    .optional(),
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi")
    .email("Format email tidak valid")
    .max(120, "Email terlalu panjang")
    .transform((v) => v.toLowerCase()),
  password: z
    .string()
    .min(8, "Password minimal 8 karakter")
    .max(128, "Password maksimal 128 karakter")
    .refine((val) => /[a-zA-Z]/.test(val) && /\d/.test(val), {
      message: "Password harus mengandung minimal 1 huruf dan 1 angka",
    }),
  gender: userGenderSchema,
  birth_year: birthYearSchema,
});

export const verifyEmailCodeSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi")
    .email("Format email tidak valid")
    .transform((v) => v.toLowerCase()),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Kode verifikasi harus 6 digit angka"),
});

export const resendEmailCodeSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi")
    .email("Format email tidak valid")
    .transform((v) => v.toLowerCase()),
});

export const forgotPasswordEmailSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi")
    .email("Format email tidak valid")
    .max(120, "Email terlalu panjang")
    .transform((v) => v.toLowerCase()),
});

export const resetPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi")
    .email("Format email tidak valid")
    .transform((v) => v.toLowerCase()),
  resetToken: z.string().trim().min(32, "Token reset tidak valid").max(256),
  password: z
    .string()
    .min(8, "Password minimal 8 karakter")
    .max(128, "Password maksimal 128 karakter")
    .refine((val) => /[a-zA-Z]/.test(val) && /\d/.test(val), {
      message: "Password harus mengandung minimal 1 huruf dan 1 angka",
    }),
});

export const challengeCompletionInputSchema = z.object({
  challengeId: z.string().trim().min(1),
  attemptToken: z.string().trim().min(6).max(120),
  nodeId: z.string().trim().max(60).optional(),
  mapId: z
    .enum(["understanding-problems", "analyzing-perspectives", "speaking"])
    .optional(),
  selectedLevel: z.enum([
    "Beginner",
    "Developing",
    "Intermediate",
    "Advanced",
    "Expert",
  ]),
  stageDurations: z.object({
    stage1Sec: z.number().int().min(0).max(7200),
    stage2Sec: z.number().int().min(0).max(7200),
    stage3Sec: z.number().int().min(0).max(7200),
  }),
  answers: z.object({
    stage1Q1: z.string().max(4000).default(""),
    stage1Q2: z.string().max(4000).default(""),
    stage2Q1: z.string().max(4000).default(""),
    stage2Q2: z.string().max(4000).default(""),
  }),
  recordingDurationSec: z.number().int().min(0).max(3600).default(0),
});

export interface ChallengeHistoryRecord {
  id: string;
  user_id: string;
  challenge_id: string;
  challenge_title: string;
  category_name: string;
  node_scope: string;
  selected_level: MainUserLevel;
  stage1_duration_sec: number;
  stage2_duration_sec: number;
  stage3_duration_sec: number;
  score_understanding: number;
  score_analyzing: number;
  score_speaking: number;
  xp_understanding: number;
  xp_analyzing: number;
  xp_speaking: number;
  evaluation_source: "ai_assessment" | "provisional_completion";
  leveled_up: boolean;
  level_before: MainUserLevel;
  level_after: MainUserLevel;
  completed_at: string;
}

export interface XpTransactionRecord {
  id: string;
  user_id: string;
  challenge_history_id: string | null;
  challenge_id: string;
  map_id: "understanding-problems" | "analyzing-perspectives" | "speaking";
  xp_earned: number;
  source?: "challenge_completion" | "daily_quest";
  reference_id?: string;
  created_at: string;
}

export interface CriterionEvaluationItem {
  name: string;
  weight: number;
  score: number;
  reason: string;
  evidence: string;
  missing: string;
}

export interface CompetencyAssessmentResult {
  competency: "understanding-problems" | "analyzing-perspectives" | "speaking";
  score: number;
  criteria: CriterionEvaluationItem[];
  feedback: string;
  articulationEvaluated?: boolean;
}

export interface ChallengeSessionRecord {
  id: string;
  user_id: string;
  challenge_id: string;
  node_scope: string;
  selected_level: MainUserLevel;
  session_status: "active" | "completed" | "abandoned" | "failed_refunded";
  evaluation_status: "pending" | "processing" | "completed" | "failed";
  energy_transaction_id: string | null;
  stage_progress: 1 | 2 | 3;
  stage1_duration_sec: number;
  stage2_duration_sec: number;
  stage3_duration_sec: number;
  answers: {
    stage1Q1: string;
    stage1Q2: string;
    stage2Q1: string;
    stage2Q2: string;
  };
  transcript: string;
  audio_duration_sec: number;
  evaluation_error: string | null;
  started_at: string;
  completed_at: string | null;
}

export const startSessionInputSchema = z.object({
  challengeId: z.string().trim().min(1),
  nodeId: z.string().trim().max(60).optional(),
  mapId: z
    .enum(["understanding-problems", "analyzing-perspectives", "speaking"])
    .optional(),
  selectedLevel: z.enum([
    "Beginner",
    "Developing",
    "Intermediate",
    "Advanced",
    "Expert",
  ]),
});

export const updateSessionDraftSchema = z.object({
  sessionId: z.string().trim().min(1),
  stageProgress: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  stageDurations: z
    .object({
      stage1Sec: z.number().int().min(0).max(7200),
      stage2Sec: z.number().int().min(0).max(7200),
      stage3Sec: z.number().int().min(0).max(7200),
    })
    .optional(),
  answers: z
    .object({
      stage1Q1: z.string().max(2500),
      stage1Q2: z.string().max(2500),
      stage2Q1: z.string().max(2500),
      stage2Q2: z.string().max(2500),
    })
    .optional(),
});

// ============================================================================
// ADMIN DASHBOARD TYPES (Overview, Users, Activity, Evaluations, Audit Log)
// ============================================================================

export interface AdminOverviewStats {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  totalContent: number;
  publishedContent: number;
  draftContent: number;
  totalCategories: number;
  totalChallenges: number;
  totalEvaluations: number;
}

export interface AdminUserListItem {
  id: string;
  username: string;
  display_name: string;
  email: string;
  avatar_url: string;
  role: UserRole;
  skill_level: MainUserLevel;
  total_xp: number;
  current_streak: number;
  is_active: boolean;
  created_at: string;
  last_activity_at: string | null;
  challenges_count: number;
  evaluations_count: number;
}

export interface AdminActivityItem {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  user_avatar: string;
  activity_type:
    | "challenge_started"
    | "challenge_completed"
    | "evaluation"
    | "account_created";
  title: string;
  detail: string;
  created_at: string;
}

export interface AdminEvaluationItem {
  id: string;
  session_id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  challenge_id: string;
  content_title: string;
  competency: "understanding-problems" | "analyzing-perspectives" | "speaking";
  final_score: number;
  feedback: string;
  evaluation_status: string;
  evaluation_source: string;
  model_used: string;
  component_scores: CriterionEvaluationItem[];
  created_at: string;
}

export interface AdminAuditLogItem {
  id: string;
  admin_id: string;
  admin_name: string;
  admin_email: string;
  action:
    | "user_updated"
    | "user_activated"
    | "user_deactivated"
    | "user_deleted";
  target_user_id: string;
  target_user_email: string;
  target_user_name: string;
  status: "success" | "denied" | "error";
  details: string;
  created_at: string;
}

export interface AdminUserDetailProfile {
  preferred_language: AppLanguage;
  gender: UserGender | null;
  birth_year: number | null;
  email_verified: boolean;
  onboarding_completed: boolean;
  favorite_social_media: SocialMediaPlatform[];
  daily_social_media_duration: SocialMediaDuration | null;
  discovery_source: DiscoverySource | null;
}

export interface AdminUserDetail {
  user: AdminUserListItem;
  profile: AdminUserDetailProfile;
  xpByMap: {
    "understanding-problems": number;
    "analyzing-perspectives": number;
    speaking: number;
  };
  challengeHistory: ChallengeHistoryRecord[];
  evaluations: AdminEvaluationItem[];
  activities: AdminActivityItem[];
}

export interface AdminOverviewData {
  stats: AdminOverviewStats;
  recentUsers: AdminUserListItem[];
  recentActivities: AdminActivityItem[];
  evaluationOverview: {
    averageUnderstanding: number;
    averageAnalyzing: number;
    averageSpeaking: number;
    totalEvaluations: number;
    recentEvaluations: AdminEvaluationItem[];
  };
  activitySummary: {
    activeLast24h: number;
    activeLast7d: number;
    challengesCompleted7d: number;
    evaluations7d: number;
  };
}

export type TutorialStatus =
  | "not_started"
  | "in_progress"
  | "skipped"
  | "completed";

export interface UserTutorialState {
  user_id: string;
  status: TutorialStatus;
  current_step: number;
  started_at: string | null;
  completed_at: string | null;
  updated_at: string;
}

export const tutorialUpdateSchema = z.object({
  action: z.enum(["start", "restart", "progress", "skip", "complete"]),
  current_step: z.number().int().min(0).max(20).optional(),
});

export const adminUserUpdateSchema = z
  .object({
    display_name: z
      .string()
      .trim()
      .min(2, "Nama tampilan minimal 2 karakter")
      .max(60, "Nama tampilan maksimal 60 karakter")
      .optional(),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, "Username minimal 3 karakter")
      .max(24, "Username maksimal 24 karakter")
      .regex(
        /^[a-z0-9._-]+$/,
        "Username hanya boleh huruf kecil, angka, titik, garis bawah, atau tanda hubung"
      )
      .optional(),
    skill_level: skillLevelSchema.optional(),
    is_active: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu perubahan harus dikirim",
  });
