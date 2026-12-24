import { z } from "zod";

export type UserRole = "user" | "admin";
export type DifficultyLevel = "Beginner" | "Intermediate" | "Advanced";
export type ContentStatus = "draft" | "published";

export interface PublicUser {
  id: string;
  username: string;
  display_name: string;
  email: string;
  avatar_url: string;
  role: UserRole;
  skill_level: DifficultyLevel;
  total_xp: number;
  current_streak: number;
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

export const loginInputSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi")
    .email("Format email tidak valid")
    .transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Password wajib diisi"),
});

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
});
