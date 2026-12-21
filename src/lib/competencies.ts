export interface CompetencyItem {
  slug: string;
  name: string;
  shortName: string;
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
    level: 3,
    progressPct: 68,
    xpLabel: "340 / 500 XP",
    mascotSrc: "/images/mascot-understanding.jpg",
    accentHex: "#6258D9",
    bgClass: "bg-primary-soft",
    borderClass: "border-primary-indigo/30 hover:border-primary-indigo",
    barClass: "bg-primary-indigo",
    pillClass: "bg-primary-indigo text-pure-white",
    description:
      "Mengidentifikasi inti masalah, konteks, dan akar penyebab dari isu digital.",
  },
  {
    slug: "analyzing-perspectives",
    name: "Analyzing Perspectives",
    shortName: "Analyzing Perspectives",
    level: 2,
    progressPct: 45,
    xpLabel: "180 / 400 XP",
    mascotSrc: "/images/mascot-perspectives.jpg",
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
    level: 4,
    progressPct: 82,
    xpLabel: "490 / 600 XP",
    mascotSrc: "/images/mascot-speaking.jpg",
    accentHex: "#AEE5CE",
    bgClass: "bg-tertiary-soft",
    borderClass: "border-mint-accent hover:border-mint-dark",
    barClass: "bg-mint-dark",
    pillClass: "bg-mint-accent text-deep-charcoal",
    description:
      "Menyampaikan argumen dan kesimpulan secara terstruktur, jelas, dan percaya diri.",
  },
];
