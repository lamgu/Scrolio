import type { DiscoverySource } from "./types";

export interface DiscoverySourceOption {
  value: DiscoverySource;
  label: string;
}

export const DISCOVERY_SOURCE_OPTIONS: readonly DiscoverySourceOption[] = [
  { value: "Social Media", label: "Social Media" },
  { value: "Friends or Family", label: "Friends or Family" },
  { value: "School or University", label: "School or University" },
  { value: "Teacher or Lecturer", label: "Teacher or Lecturer" },
  { value: "Search Engine", label: "Search Engine" },
  { value: "Online Community", label: "Online Community" },
  { value: "Advertisement", label: "Advertisement" },
  { value: "Other", label: "Other" },
] as const;

export interface OnboardingFeatureSlide {
  id: "discover" | "challenge" | "evaluation";
  stepLabel: string;
  title: string;
  description: string;
  highlights: readonly string[];
  mascotSrc: string;
  mascotAlt: string;
  accentBg: string;
  accentText: string;
}

export const ONBOARDING_SLIDES: readonly OnboardingFeatureSlide[] = [
  {
    id: "discover",
    stepLabel: "Fitur 1 dari 3",
    title: "Discover Feed",
    description:
      "Tempat kamu menemukan konten pilihan yang dikurasi khusus untuk melatih cara berpikir kritis, bukan sekadar scrolling tanpa arah.",
    highlights: [
      "Konten aktual yang dikurasi admin sesuai topik",
      "Ringkasan konteks singkat sebelum mulai berpikir",
      "Filter kategori & tingkat kesulitan yang relevan",
    ],
    mascotSrc: "/images/Tilo.svg",
    mascotAlt: "Tilo — Understanding Problems",
    accentBg: "bg-warm-cream",
    accentText: "text-deep-charcoal",
  },
  {
    id: "challenge",
    stepLabel: "Fitur 2 dari 3",
    title: "Tantangan Latihan",
    description:
      "Ikuti tantangan 3 tahap: pahami masalahnya, bandingkan berbagai sudut pandang, lalu latih kemampuan berbicara kamu secara langsung.",
    highlights: [
      "Tahap 1: Understanding Problems — temukan inti masalah",
      "Tahap 2: Analyzing Perspectives — timbang sudut pandang",
      "Tahap 3: Speaking — sampaikan pendapatmu dengan percaya diri",
    ],
    mascotSrc: "/images/Bibi.svg",
    mascotAlt: "Bibi — Analyzing Perspectives",
    accentBg: "bg-secondary-soft",
    accentText: "text-secondary-coral-dark",
  },
  {
    id: "evaluation",
    stepLabel: "Fitur 3 dari 3",
    title: "Hasil Evaluasi & Perkembangan",
    description:
      "Pantau hasil latihan, perolehan XP di setiap Learning Map, dan perkembangan kemampuan berpikir kritis kamu dari waktu ke waktu.",
    highlights: [
      "Umpan balik terstruktur untuk setiap kompetensi",
      "Riwayat latihan dan perolehan XP di Activity & Learning Maps",
      "Kenaikan level otomatis seiring konsistensi latihanmu",
    ],
    mascotSrc: "/images/Jupi.svg",
    mascotAlt: "Jupi — Speaking",
    accentBg: "bg-primary-soft",
    accentText: "text-primary-indigo",
  },
] as const;
