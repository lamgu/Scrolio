import type {
  AppLanguage,
  DiscoverySource,
  SocialMediaDuration,
  SocialMediaPlatform,
} from "./types";

export interface LanguageOption {
  value: AppLanguage;
  label: string;
}

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { value: "id", label: "Bahasa Indonesia" },
  { value: "en", label: "English" },
] as const;

export interface SocialMediaOption {
  value: SocialMediaPlatform;
  label: string;
}

export const SOCIAL_MEDIA_OPTIONS: readonly SocialMediaOption[] = [
  { value: "Instagram", label: "Instagram" },
  { value: "TikTok", label: "TikTok" },
  { value: "Twitter", label: "Twitter / X" },
  { value: "Threads", label: "Threads" },
] as const;

export interface SocialDurationOption {
  value: SocialMediaDuration;
  labelId: string;
  labelEn: string;
}

export const SOCIAL_DURATION_OPTIONS: readonly SocialDurationOption[] = [
  { value: "< 1 hour", labelId: "< 1 jam / hari", labelEn: "< 1 hour / day" },
  { value: "1 - 2 hours", labelId: "1 – 2 jam / hari", labelEn: "1 – 2 hours / day" },
  { value: "3 - 4 hours", labelId: "3 – 4 jam / hari", labelEn: "3 – 4 hours / day" },
  { value: "> 4 hours", labelId: "> 4 jam / hari", labelEn: "> 4 hours / day" },
] as const;

export interface DiscoverySourceOption {
  value: DiscoverySource;
  labelId: string;
  labelEn: string;
}

export const DISCOVERY_SOURCE_OPTIONS: readonly DiscoverySourceOption[] = [
  { value: "Social Media", labelId: "Media Sosial", labelEn: "Social Media" },
  {
    value: "Friends or Family",
    labelId: "Teman atau Keluarga",
    labelEn: "Friends or Family",
  },
  {
    value: "School or University",
    labelId: "Sekolah atau Kampus",
    labelEn: "School or University",
  },
  {
    value: "Teacher or Lecturer",
    labelId: "Guru atau Dosen",
    labelEn: "Teacher or Lecturer",
  },
  {
    value: "Search Engine",
    labelId: "Mesin Pencari",
    labelEn: "Search Engine",
  },
  {
    value: "Online Community",
    labelId: "Komunitas Online",
    labelEn: "Online Community",
  },
  { value: "Advertisement", labelId: "Iklan", labelEn: "Advertisement" },
  { value: "Other", labelId: "Lainnya", labelEn: "Other" },
] as const;
