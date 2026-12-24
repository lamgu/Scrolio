export interface CompetencyItem {
  slug: string;
  name: string;
  shortName: string;
  keyword: string;
  mascotName: "Tilo" | "Bibi" | "Jupi";
  level: number;
  progressPct: number;
  xpLabel: string;
  mascotSrc: string;
  accentHex: string;
  bgClass: string;
  borderClass: string;
  barClass: string;
  pillClass: string;
  description: string;
}

export const COMPETENCIES: CompetencyItem[] = [
  {
    slug: "understanding-problems",
    name: "Understanding Problems",
    shortName: "Understanding Problems",
    keyword: "Understand",
    mascotName: "Tilo",
    level: 3,
    progressPct: 68,
    xpLabel: "340 / 500 XP",
    mascotSrc: "/images/Tilo.svg",
    accentHex: "#F5D66E",
    bgClass: "bg-warm-cream",
    borderClass: "border-soft-yellow/80 hover:border-soft-yellow",
    barClass: "bg-soft-yellow",
    pillClass: "bg-soft-yellow text-deep-charcoal",
    description:
      "Mengidentifikasi inti masalah, konteks, dan akar penyebab dari isu digital.",
  },
  {
    slug: "analyzing-perspectives",
    name: "Analyzing Perspectives",
    shortName: "Analyzing Perspectives",
    keyword: "Analyze",
    mascotName: "Bibi",
    level: 2,
    progressPct: 45,
    xpLabel: "180 / 400 XP",
    mascotSrc: "/images/Bibi.svg",
    accentHex: "#FF826E",
    bgClass: "bg-secondary-soft",
    borderClass: "border-secondary-coral/40 hover:border-secondary-coral",
    barClass: "bg-secondary-coral",
    pillClass: "bg-secondary-coral text-deep-charcoal",
    description:
      "Mengevaluasi bukti, asumsi, dan berbagai sudut pandang secara objektif.",
  },
  {
    slug: "speaking",
    name: "Speaking",
    shortName: "Speaking",
    keyword: "Express",
    mascotName: "Jupi",
    level: 4,
    progressPct: 82,
    xpLabel: "490 / 600 XP",
    mascotSrc: "/images/Jupi.svg",
    accentHex: "#6258D9",
    bgClass: "bg-primary-soft",
    borderClass: "border-primary-indigo/30 hover:border-primary-indigo",
    barClass: "bg-primary-indigo",
    pillClass: "bg-primary-indigo text-pure-white",
    description:
      "Menyampaikan argumen dan kesimpulan secara terstruktur, jelas, dan percaya diri.",
  },
];
