import type { MainUserLevel } from "./types";

export interface SkillLevelOption {
  value: MainUserLevel;
  title: string;
  badge: string;
  description: string;
  durationLabel: string;
}

export const SKILL_LEVEL_OPTIONS: readonly SkillLevelOption[] = [
  {
    value: "Beginner",
    title: "Beginner",
    badge: "Pemula",
    description:
      "Baru mulai melatih berpikir kritis dan berbicara terstruktur dengan panduan dasar.",
    durationLabel: "5 menit / tantangan",
  },
  {
    value: "Developing",
    title: "Developing",
    badge: "Berkembang",
    description:
      "Sudah terbiasa memahami inti isu dan mulai membandingkan beberapa sudut pandang.",
    durationLabel: "7 menit / tantangan",
  },
  {
    value: "Intermediate",
    title: "Intermediate",
    badge: "Menengah",
    description:
      "Mampu menganalisis argumen dari berbagai perspektif dan menyusun pendapat runtut.",
    durationLabel: "10 menit / tantangan",
  },
  {
    value: "Advanced",
    title: "Advanced",
    badge: "Lanjutan",
    description:
      "Terbiasa mengkritisi isu kompleks serta mempresentasikan argumen secara meyakinkan.",
    durationLabel: "12 menit / tantangan",
  },
  {
    value: "Expert",
    title: "Expert",
    badge: "Mahir",
    description:
      "Siap menghadapi analisis mendalam dan penyampaian perspektif komprehensif.",
    durationLabel: "15 menit / tantangan",
  },
] as const;

export function getSkillLevelOption(
  level: MainUserLevel
): SkillLevelOption {
  return (
    SKILL_LEVEL_OPTIONS.find((opt) => opt.value === level) ??
    SKILL_LEVEL_OPTIONS[0]
  );
}
