import { z } from "zod";
import type { LearningMapId } from "./progression";

export interface RubricCriterionConfig {
  id: string;
  name: string;
  criteria: string;
  weight: number; // Integer 1..100, sum per competency MUST equal 100
}

export interface AssessmentQuestionConfig {
  id: "s1_q1" | "s1_q2" | "s2_q1" | "s2_q2" | "s3_speaking";
  stage: 1 | 2 | 3;
  competency: LearningMapId;
  question: string;
  instructions: string;
  placeholder: string;
  expectedAnswer: string;
  keyPoints: string[];
  alternativeAnswers: string[];
}

export interface ContentAssessmentConfig {
  questions: AssessmentQuestionConfig[];
  rubrics: Record<LearningMapId, RubricCriterionConfig[]>;
}

export const rubricCriterionSchema = z.object({
  id: z.string().trim().min(1).max(60),
  name: z.string().trim().min(2, "Nama komponen wajib diisi").max(120),
  criteria: z.string().trim().min(3, "Kriteria penilaian wajib diisi").max(320),
  weight: z.coerce.number().int().min(1).max(100),
});

export const assessmentQuestionSchema = z.object({
  id: z.enum(["s1_q1", "s1_q2", "s2_q1", "s2_q2", "s3_speaking"]),
  stage: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  competency: z.enum([
    "understanding-problems",
    "analyzing-perspectives",
    "speaking",
  ]),
  question: z.string().trim().min(5, "Pertanyaan minimal 5 karakter").max(320),
  instructions: z.string().trim().max(400).default(""),
  placeholder: z.string().trim().max(180).default(""),
  expectedAnswer: z.string().trim().max(1200).default(""),
  keyPoints: z.array(z.string().trim().min(1).max(240)).max(12).default([]),
  alternativeAnswers: z
    .array(z.string().trim().min(1).max(320))
    .max(10)
    .default([]),
});

function validateRubricTotal(items: RubricCriterionConfig[]): boolean {
  const sum = items.reduce((acc, item) => acc + item.weight, 0);
  return items.length > 0 && sum === 100;
}

export const contentAssessmentConfigSchema = z
  .object({
    questions: z.array(assessmentQuestionSchema).min(4).max(5),
    rubrics: z.object({
      "understanding-problems": z.array(rubricCriterionSchema).min(1).max(8),
      "analyzing-perspectives": z.array(rubricCriterionSchema).min(1).max(8),
      speaking: z.array(rubricCriterionSchema).min(1).max(8),
    }),
  })
  .superRefine((data, ctx) => {
    const maps: { id: LearningMapId; label: string }[] = [
      { id: "understanding-problems", label: "Understanding Problems" },
      { id: "analyzing-perspectives", label: "Analyzing Perspectives" },
      { id: "speaking", label: "Speaking" },
    ];
    for (const m of maps) {
      if (!validateRubricTotal(data.rubrics[m.id])) {
        const sum = data.rubrics[m.id].reduce((acc, item) => acc + item.weight, 0);
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["rubrics", m.id],
          message: `Total bobot rubrik ${m.label} harus tepat 100% (saat ini ${sum}%).`,
        });
      }
    }
  });

export const DEFAULT_RUBRICS: Record<LearningMapId, RubricCriterionConfig[]> = {
  "understanding-problems": [
    {
      id: "up_problem_id",
      name: "Ketepatan identifikasi masalah",
      criteria: "Ketepatan mengidentifikasi inti persoalan utama pada konten.",
      weight: 30,
    },
    {
      id: "up_cause",
      name: "Pemahaman penyebab",
      criteria: "Kemampuan menjelaskan faktor atau akar penyebab munculnya masalah.",
      weight: 30,
    },
    {
      id: "up_impact",
      name: "Identifikasi pihak terdampak dan dampak",
      criteria: "Kejelasan menyebutkan siapa yang terdampak dan konsekuensinya.",
      weight: 20,
    },
    {
      id: "up_relevance",
      name: "Relevansi pemahaman",
      criteria: "Keterkaitan dan kedalaman pemahaman terhadap konteks isu.",
      weight: 20,
    },
  ],
  "analyzing-perspectives": [
    {
      id: "ap_diversity",
      name: "Keragaman perspektif",
      criteria: "Kemampuan melihat isu dari lebih dari satu sudut pandang secara adil.",
      weight: 25,
    },
    {
      id: "ap_argument",
      name: "Kualitas argumentasi",
      criteria: "Kejelasan logika, alasan, dan alur penalaran pendapat sendiri.",
      weight: 30,
    },
    {
      id: "ap_evidence",
      name: "Evaluasi bukti dan informasi",
      criteria: "Kemampuan menilai fakta, asumsi, atau informasi dari konten/komentar.",
      weight: 25,
    },
    {
      id: "ap_conclusion",
      name: "Kesimpulan dan pertimbangan",
      criteria: "Kematangan sikap dan kesimpulan yang mempertimbangkan berbagai sisi.",
      weight: 20,
    },
  ],
  speaking: [
    {
      id: "sp_structure",
      name: "Struktur penyampaian",
      criteria: "Keteraturan alur presentasi dari masalah, perspektif, hingga kesimpulan.",
      weight: 25,
    },
    {
      id: "sp_clarity",
      name: "Kejelasan dan kelancaran",
      criteria: "Kejelasan gagasan dan kelancaran alur penyampaian lisan.",
      weight: 25,
    },
    {
      id: "sp_consistency",
      name: "Konsistensi dengan jawaban tertulis",
      criteria: "Keselarasan makna antara presentasi lisan dengan analisis Stage 1 & 2.",
      weight: 30,
    },
    {
      id: "sp_articulation",
      name: "Artikulasi dan penyampaian",
      criteria: "Kejelasan pelafalan, intonasi, dan kualitas penyampaian audio.",
      weight: 20,
    },
  ],
};

/**
 * Generates clean, ready-to-edit default Admin Assessment Config for any content item.
 */
export function buildDefaultAssessmentConfig(content?: {
  title?: string;
  context?: string;
}): ContentAssessmentConfig {
  const titleHint = content?.title?.trim() || "konten ini";
  const contextHint = content?.context?.trim() || "";

  return {
    questions: [
      {
        id: "s1_q1",
        stage: 1,
        competency: "understanding-problems",
        question: "Apa masalah utama dalam postingan tersebut?",
        instructions: "Jelaskan inti permasalahan dengan bahasamu sendiri.",
        placeholder: "I think the main problem is...",
        expectedAnswer: contextHint
          ? `Inti permasalahan terkait ${titleHint}: ${contextHint}`
          : `Pengguna mampu mengidentifikasi inti masalah utama yang dibahas dalam ${titleHint}.`,
        keyPoints: [
          "Menyebutkan inti isu utama secara jelas",
          "Membedakan fakta pokok dari detail sekunder",
        ],
        alternativeAnswers: [
          "Jawaban dengan susunan kalimat berbeda tetap diterima selama makna inti permasalahannya tepat.",
        ],
      },
      {
        id: "s1_q2",
        stage: 1,
        competency: "understanding-problems",
        question: "Mengapa masalah pada postingan tersebut terjadi dan siapa yang terdampak?",
        instructions: "Sebutkan penyebab utama, pihak terdampak, dan relevansinya.",
        placeholder: "I think this problem happens because...",
        expectedAnswer:
          "Menjelaskan faktor penyebab masalah, mengidentifikasi pihak yang terdampak, serta dampak yang ditimbulkan.",
        keyPoints: [
          "Menjelaskan penyebab logis terjadinya masalah",
          "Mengidentifikasi pihak yang terdampak",
          "Menyebutkan dampak atau alasan mengapa isu ini penting",
        ],
        alternativeAnswers: [
          "Analisis penyebab struktural maupun perilaku individu sama-sama diterima bila relevan dengan konten.",
        ],
      },
      {
        id: "s2_q1",
        stage: 2,
        competency: "analyzing-perspectives",
        question: "Bagaimana sudut pandang lain menanggapi postingan tersebut?",
        instructions:
          "Pertimbangkan minimal dua sudut pandang berbeda secara objektif.",
        placeholder: "From another perspective...",
        expectedAnswer:
          "Memetakan lebih dari satu perspektif (misalnya pihak pro, kontra, atau terdampak) beserta alasannya.",
        keyPoints: [
          "Menampilkan sudut pandang berbeda dari satu sisi saja",
          "Menjelaskan alasan atau kepentingan di balik perspektif tersebut",
        ],
        alternativeAnswers: [
          "Perspektif yang diambil dari komentar pilihan maupun sudut pandang sosial relevan dapat diterima.",
        ],
      },
      {
        id: "s2_q2",
        stage: 2,
        competency: "analyzing-perspectives",
        question: "Bagaimana pendapatmu sendiri terhadap postingan tersebut dan apa alasannya?",
        instructions:
          "Sampaikan kesimpulan pribadimu disertai alasan atau bukti pendukung.",
        placeholder: "In my opinion...",
        expectedAnswer:
          "Menyampaikan posisi atau kesimpulan pribadi yang logis dengan bukti/pertimbangan yang mendukung.",
        keyPoints: [
          "Sikap atau kesimpulan pribadi jelas",
          "Didukung alasan logis atau evaluasi bukti/informasi",
        ],
        alternativeAnswers: [
          "Pendapat pribadi yang berbeda tetap dinilai tinggi selama argumentasinya logis dan berbasis pertimbangan kritis.",
        ],
      },
      {
        id: "s3_speaking",
        stage: 3,
        competency: "speaking",
        question:
          "Sampaikan pemahamanmu, perspektif yang dipertimbangkan, serta kesimpulanmu secara lisan.",
        instructions:
          "Susun secara runtut: masalah utama → berbagai sudut pandang → pendapat & kesimpulanmu.",
        placeholder: "",
        expectedAnswer:
          "Presentasi lisan terstruktur, jelas, lancar, dan konsisten secara makna dengan jawaban Stage 1 dan Stage 2.",
        keyPoints: [
          "Pembukaan & alur penyampaian terstruktur",
          "Konsisten secara makna dengan analisis tertulis Stage 1 & 2",
          "Penutup atau kesimpulan disampaikan secara jelas",
        ],
        alternativeAnswers: [
          "Tidak harus membacakan jawaban tertulis kata per kata; konsistensi makna yang diutamakan.",
        ],
      },
    ],
    rubrics: {
      "understanding-problems": DEFAULT_RUBRICS["understanding-problems"].map(
        (r) => ({ ...r })
      ),
      "analyzing-perspectives": DEFAULT_RUBRICS["analyzing-perspectives"].map(
        (r) => ({ ...r })
      ),
      speaking: DEFAULT_RUBRICS.speaking.map((r) => ({ ...r })),
    },
  };
}
