import { z } from "zod";
import type { LearningMapId } from "./progression";
import type { RubricCriterionConfig } from "./assessment-config";

export interface ScoringCriterionItem {
  id: string;
  name: string;
  description: string;
  weight: number; // Integer 1..100, sum per category MUST equal 100 on publish
  scaleMax: number; // Default 100
  indicators: string[]; // Ordered lowest -> highest performance descriptors
  goodExample: string;
  howAiEvaluates: string;
}

export interface CategoryAiReferenceConfig {
  expectedAnswer: string;
  keyPoints: string[];
  acceptableAlternatives: string[];
  evaluationInstructions: string;
  scoringGuidelines: string;
}

export interface ScoringCategoryConfig {
  id: LearningMapId;
  name: string;
  summary: string;
  criteria: ScoringCriterionItem[];
  aiReference: CategoryAiReferenceConfig;
}

export interface ScoringConfigurationPayload {
  categories: Record<LearningMapId, ScoringCategoryConfig>;
}

export type ScoringConfigStatus = "draft" | "published" | "archived";

export interface ScoringConfigurationRecord {
  id: string;
  versionNumber: number;
  status: ScoringConfigStatus;
  notes: string;
  config: ScoringConfigurationPayload;
  createdBy: string | null;
  publishedBy: string | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export const SCORING_CATEGORY_ORDER: LearningMapId[] = [
  "understanding-problems",
  "analyzing-perspectives",
  "speaking",
];

// ============================================================================
// ZOD SCHEMAS (Strict 100% weight validation per category for publish)
// ============================================================================

export const scoringCriterionSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(2, "Nama kriteria minimal 2 karakter").max(120),
  description: z
    .string()
    .trim()
    .min(5, "Deskripsi kriteria minimal 5 karakter")
    .max(360),
  weight: z.coerce.number().int().min(1, "Bobot minimal 1%").max(100),
  scaleMax: z.coerce.number().int().min(10).max(100).default(100),
  indicators: z
    .array(z.string().trim().min(2).max(260))
    .min(1, "Minimal 1 indikator penilaian")
    .max(8),
  goodExample: z.string().trim().max(500).default(""),
  howAiEvaluates: z.string().trim().max(400).default(""),
});

export const categoryAiReferenceSchema = z.object({
  expectedAnswer: z.string().trim().max(1200).default(""),
  keyPoints: z.array(z.string().trim().min(1).max(240)).max(12).default([]),
  acceptableAlternatives: z
    .array(z.string().trim().min(1).max(320))
    .max(10)
    .default([]),
  evaluationInstructions: z.string().trim().max(800).default(""),
  scoringGuidelines: z.string().trim().max(800).default(""),
});

export const scoringCategorySchema = z.object({
  id: z.enum([
    "understanding-problems",
    "analyzing-perspectives",
    "speaking",
  ]),
  name: z.string().trim().min(2).max(80),
  summary: z.string().trim().max(260).default(""),
  criteria: z.array(scoringCriterionSchema).min(1).max(10),
  aiReference: categoryAiReferenceSchema,
});

export const scoringConfigDraftSchema = z.object({
  categories: z.object({
    "understanding-problems": scoringCategorySchema,
    "analyzing-perspectives": scoringCategorySchema,
    speaking: scoringCategorySchema,
  }),
});

export const scoringConfigPublishSchema = scoringConfigDraftSchema.superRefine(
  (data, ctx) => {
    for (const catId of SCORING_CATEGORY_ORDER) {
      const cat = data.categories[catId];
      const totalWeight = cat.criteria.reduce((acc, c) => acc + c.weight, 0);
      if (totalWeight !== 100) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["categories", catId, "criteria"],
          message: `Total bobot kategori ${cat.name} harus tepat 100% (saat ini ${totalWeight}%).`,
        });
      }
    }
  }
);

export function getCategoryWeightTotal(cat: ScoringCategoryConfig): number {
  return cat.criteria.reduce((sum, item) => sum + (Number(item.weight) || 0), 0);
}

/**
 * Converts a ScoringCategoryConfig into the RubricCriterionConfig[] format
 * consumed directly by the AI Evaluation Engine (`ai-assessment.ts`).
 */
export function toRubricCriteria(
  cat: ScoringCategoryConfig
): RubricCriterionConfig[] {
  return cat.criteria.map((c) => {
    const indicatorNote =
      c.indicators.length > 0
        ? ` Indikator: ${c.indicators.join(" | ")}`
        : "";
    return {
      id: c.id,
      name: c.name,
      criteria: `${c.description}${indicatorNote}`.slice(0, 320),
      weight: c.weight,
    };
  });
}

// ============================================================================
// DEFAULT PUBLISHED SCORING CONFIGURATION (Version 1 Seed — Single Source)
// ============================================================================

export function buildDefaultScoringConfiguration(): ScoringConfigurationPayload {
  return {
    categories: {
      "understanding-problems": {
        id: "understanding-problems",
        name: "Understanding Problems",
        summary:
          "Menilai kemampuan mengidentifikasi inti persoalan, akar penyebab, pihak terdampak, dan relevansi isu.",
        criteria: [
          {
            id: "up_problem_id",
            name: "Problem Identification",
            description:
              "Kemampuan mengidentifikasi inti permasalahan utama dari konten yang diberikan secara jelas.",
            weight: 30,
            scaleMax: 100,
            indicators: [
              "Tidak mampu mengidentifikasi inti masalah.",
              "Mengidentifikasi masalah tetapi masih terlalu umum atau kurang tepat.",
              "Mengidentifikasi masalah dengan cukup tepat sesuai konteks konten.",
              "Mengidentifikasi inti masalah secara jelas, spesifik, dan akurat.",
            ],
            goodExample:
              "Masalah utamanya adalah potongan video singkat tanpa konteks membuat publik langsung menghakimi sebelum memeriksa kronologi utuhnya.",
            howAiEvaluates:
              "AI membandingkan makna inti jawabanmu dengan konteks konten dan key points admin — bukan sekadar mencocokkan kata yang persis sama.",
          },
          {
            id: "up_cause",
            name: "Causes",
            description:
              "Kemampuan menjelaskan faktor pemicu atau akar penyebab mengapa permasalahan tersebut bisa terjadi.",
            weight: 30,
            scaleMax: 100,
            indicators: [
              "Tidak menjelaskan penyebab masalah.",
              "Menyebutkan penyebab secara dangkal tanpa hubungan sebab-akibat.",
              "Menjelaskan penyebab utama dengan alur logika yang cukup jelas.",
              "Menguraikan akar penyebab secara mendalam, logis, dan relevan dengan konteks.",
            ],
            goodExample:
              "Hal ini terjadi karena algoritma mendorong konten emosional yang cepat viral, sementara audiens cenderung bereaksi cepat tanpa verifikasi.",
            howAiEvaluates:
              "AI memeriksa apakah kamu menjelaskan hubungan sebab-akibat yang masuk akal, termasuk faktor sistemik maupun perilaku yang relevan.",
          },
          {
            id: "up_impact",
            name: "Stakeholders & Impact",
            description:
              "Kejelasan mengidentifikasi pihak-pihak yang terdampak serta konsekuensi nyata yang timbul.",
            weight: 20,
            scaleMax: 100,
            indicators: [
              "Tidak menyebutkan pihak terdampak maupun dampaknya.",
              "Menyebutkan pihak terdampak secara samar tanpa menjelaskan konsekuensinya.",
              "Mengidentifikasi pihak terdampak dan dampak utamanya secara cukup jelas.",
              "Memetakan pihak terdampak secara spesifik beserta dampak jangka pendek atau panjangnya.",
            ],
            goodExample:
              "Pihak yang dirugikan adalah individu di dalam video yang reputasinya tercoreng serta masyarakat yang terpecah akibat informasi bias.",
            howAiEvaluates:
              "AI mengecek apakah pihak yang terlibat disebut secara konkret (bukan sekadar 'orang-orang') beserta konsekuensi logisnya.",
          },
          {
            id: "up_relevance",
            name: "Relevance",
            description:
              "Kedalaman pemahaman dan keterkaitan jawaban dengan konteks isu yang sedang dibahas.",
            weight: 20,
            scaleMax: 100,
            indicators: [
              "Jawaban keluar dari topik atau tidak berkaitan dengan konten.",
              "Jawaban masih berkaitan secara umum namun minim konteks isu.",
              "Jawaban relevan dengan konten dan menunjukkan pemahaman konteks yang baik.",
              "Jawaban sangat terfokus pada inti isu dan mengaitkan detail konten secara tajam.",
            ],
            goodExample:
              "Isu ini penting karena pola framing serupa sering membentuk opini publik secara keliru di media sosial setiap hari.",
            howAiEvaluates:
              "AI menilai konsistensi fokus jawaban terhadap isu konten serta apakah ide yang ditulis benar-benar menjawab pertanyaan.",
          },
        ],
        aiReference: {
          expectedAnswer:
            "Pengguna mengidentifikasi inti permasalahan pada konten secara tepat, menjelaskan akar penyebab yang logis, memetakan pihak terdampak beserta dampaknya, serta menjaga relevansi dengan konteks isu.",
          keyPoints: [
            "Inti persoalan utama dijelaskan dengan bahasa sendiri",
            "Penyebab logis atau faktor pemicu diuraikan jelas",
            "Pihak terdampak dan konsekuensinya disebutkan spesifik",
          ],
          acceptableAlternatives: [
            "Jawaban dengan redaksi berbeda tetap dinilai tinggi selama makna inti persoalan, penyebab, dan dampaknya relevan.",
            "Sudut pandang penyebab struktural maupun perilaku individu sama-sama diterima bila didukung alasan logis.",
          ],
          evaluationInstructions:
            "Nilai kedalaman pemahaman makna, bukan panjang kalimat atau hafalan kata kunci.",
          scoringGuidelines:
            "0-39: belum menyentuh inti isu; 40-69: relevan namun masih umum; 70-84: jelas dan mencakup sebagian besar poin; 85-100: spesifik, mendalam, dan sangat relevan.",
        },
      },

      "analyzing-perspectives": {
        id: "analyzing-perspectives",
        name: "Analyzing Perspectives",
        summary:
          "Menilai kemampuan melihat berbagai sudut pandang, kualitas argumen, evaluasi bukti, dan kesimpulan kritis.",
        criteria: [
          {
            id: "ap_diversity",
            name: "Diversity of Perspectives",
            description:
              "Kemampuan melihat isu dari lebih dari satu sudut pandang secara objektif dan berimbang.",
            weight: 25,
            scaleMax: 100,
            indicators: [
              "Hanya melihat masalah dari satu sisi saja.",
              "Menyinggung sisi lain secara singkat tanpa menjelaskan alasannya.",
              "Membandingkan minimal dua sudut pandang berbeda dengan cukup adil.",
              "Menguraikan berbagai sudut pandang secara seimbang beserta motivasi di baliknya.",
            ],
            goodExample:
              "Di satu sisi warganet merasa perlu mengkritik agar ada efek jera, namun di sisi lain pihak terkait berhak atas klarifikasi sebelum dihakimi.",
            howAiEvaluates:
              "AI menilai apakah kamu mampu melampaui satu pandangan sepihak dan memahami alasan di balik perspektif yang berbeda.",
          },
          {
            id: "ap_argument",
            name: "Argument Quality",
            description:
              "Kejelasan alur penalaran, kekuatan alasan, dan keterhubungan antarargumen dalam menyampaikan pendapat.",
            weight: 30,
            scaleMax: 100,
            indicators: [
              "Pendapat disampaikan tanpa alasan pendukung.",
              "Alasan masih lemah, emosional, atau melompat-lompat.",
              "Argumen tersusun cukup logis dan mendukung posisi yang diambil.",
              "Argumen tajam, koheren, terstruktur, dan mampu mengantisipasi sanggahan.",
            ],
            goodExample:
              "Menahan komentar sampai sumber terverifikasi jauh lebih efektif karena kritik yang berbasis data mendorong perbaikan nyata, bukan sekadar kemarahan.",
            howAiEvaluates:
              "AI mengevaluasi kualitas logika dan hubungan sebab-akibat argumenmu — pendapat berbeda tetap bisa mendapat skor tinggi jika penalarannya kuat.",
          },
          {
            id: "ap_evidence",
            name: "Evidence Evaluation",
            description:
              "Kemampuan menilai keandalan fakta, asumsi, atau informasi dari konten dan komentar.",
            weight: 25,
            scaleMax: 100,
            indicators: [
              "Menerima klaim begitu saja tanpa mempertimbangkan bukti.",
              "Menyebut perlunya fakta tanpa menelaah informasi pada konten.",
              "Mampu membedakan fakta dan opini yang muncul pada isu.",
              "Secara kritis mengevaluasi bukti, celah informasi, dan bias yang mungkin ada.",
            ],
            goodExample:
              "Klip hanya menampilkan reaksi akhir tanpa memperlihatkan pemicu awalnya, sehingga bukti yang beredar belum cukup untuk menyimpulkan pihak yang salah.",
            howAiEvaluates:
              "AI mengecek apakah kamu membedakan fakta vs asumsi serta menelaah kelengkapan informasi sebelum menyimpulkan.",
          },
          {
            id: "ap_conclusion",
            name: "Conclusion",
            description:
              "Kematangan kesimpulan atau sikap pribadi yang dirumuskan setelah mempertimbangkan berbagai sisi.",
            weight: 20,
            scaleMax: 100,
            indicators: [
              "Tidak ada kesimpulan atau sikap yang jelas.",
              "Kesimpulan tergesa-gesa dan tidak terhubung dengan analisis.",
              "Kesimpulan cukup jelas dan selaras dengan pertimbangan sebelumnya.",
              "Kesimpulan matang, terukur, adil, dan menawarkan sikap atau solusi konstruktif.",
            ],
            goodExample:
              "Menurut saya, sikap paling bijak adalah menuntut transparansi dari sumber berita sekaligus membiasakan cek silang sebelum ikut membagikan konten.",
            howAiEvaluates:
              "AI melihat apakah kesimpulanmu nyambung dengan analisis perspektif dan bukti yang telah kamu bangun sebelumnya.",
          },
        ],
        aiReference: {
          expectedAnswer:
            "Pengguna memetakan lebih dari satu sudut pandang secara adil, menilai bukti atau celah informasi secara kritis, dan merumuskan pendapat pribadi dengan argumen logis.",
          keyPoints: [
            "Menampilkan minimal dua perspektif berbeda beserta alasannya",
            "Membedakan fakta, opini, atau celah bukti pada konten",
            "Kesimpulan pribadi didukung penalaran yang konsisten",
          ],
          acceptableAlternatives: [
            "Posisi setuju, tidak setuju, maupun netral sama-sama diterima selama argumennya logis dan tidak menyalahi fakta.",
          ],
          evaluationInstructions:
            "Jangan pernah menghukum pendapat pribadi yang berbeda dari referensi; fokus pada kualitas penalaran dan keseimbangan perspektif.",
          scoringGuidelines:
            "0-39: sepihak tanpa alasan; 40-69: ada opini namun analisis perspektif/bukti masih tipis; 70-84: berimbang dan logis; 85-100: kritis, bernuansa, dan argumen sangat kokoh.",
        },
      },

      speaking: {
        id: "speaking",
        name: "Speaking",
        summary:
          "Menilai struktur presentasi lisan, kejelasan gagasan, konsistensi dengan jawaban tertulis, serta artikulasi bila audio didukung.",
        criteria: [
          {
            id: "sp_structure",
            name: "Structure",
            description:
              "Keteraturan alur penyampaian dari pengenalan masalah, perspektif, hingga kesimpulan.",
            weight: 25,
            scaleMax: 100,
            indicators: [
              "Penyampaian acak tanpa alur pembuka, isi, atau penutup.",
              "Memiliki bagian isi namun perpindahan antarpoin kurang runtut.",
              "Alur penyampaian cukup runtut dari masalah hingga pendapat pribadi.",
              "Struktur sangat jelas, runtut, dan mudah diikuti pendengar dari awal sampai penutup.",
            ],
            goodExample:
              "Pertama, inti masalahnya adalah... Jika dilihat dari dua sisi... Karena itu kesimpulan saya adalah...",
            howAiEvaluates:
              "AI memeriksa transkrip presentasimu untuk melihat apakah gagasan mengalir secara terstruktur dan mudah dipahami pendengar.",
          },
          {
            id: "sp_clarity",
            name: "Clarity & Fluency",
            description:
              "Kejelasan penyampaian ide dan kelancaran alur kalimat saat berbicara.",
            weight: 25,
            scaleMax: 100,
            indicators: [
              "Gagasan sulit dipahami atau terputus-putus.",
              "Sebagian ide dapat dipahami namun masih bertele-tele atau tidak fokus.",
              "Penyampaian cukup jelas dan lancar dengan pesan utama yang tertangkap.",
              "Gagasan disampaikan secara jernih, ringkas, lancar, dan meyakinkan.",
            ],
            goodExample:
              "Menyampaikan poin utama dengan kalimat efektif tanpa berputar-putar sehingga pendengar langsung menangkap argumennya.",
            howAiEvaluates:
              "AI menilai keterbacaan alur kalimat, ketajaman penyampaian gagasan, serta tidak adanya pengulangan yang membingungkan pada transkrip.",
          },
          {
            id: "sp_consistency",
            name: "Consistency with Written Responses",
            description:
              "Keselarasan makna antara presentasi lisan dengan analisis tertulis pada Stage 1 dan Stage 2.",
            weight: 30,
            scaleMax: 100,
            indicators: [
              "Isi presentasi bertolak belakang atau tidak berkaitan dengan jawaban tertulis.",
              "Hanya menyinggung sebagian kecil dari analisis Stage 1 atau Stage 2.",
              "Makna presentasi selaras dengan sebagian besar ide tertulis sebelumnya.",
              "Presentasi merangkum dan menghidupkan kembali pemahaman serta analisis Stage 1 & 2 secara utuh.",
            ],
            goodExample:
              "Menjelaskan kembali inti masalah dan pertimbangan dari Stage 1–2 secara natural dengan gaya bahasa lisan sendiri.",
            howAiEvaluates:
              "AI membandingkan kesamaan MAKNA antara transkrip Stage 3 dengan jawaban tertulis Stage 1 & 2 — kamu tidak perlu membaca teks kata per kata.",
          },
          {
            id: "sp_articulation",
            name: "Articulation & Delivery",
            description:
              "Kejelasan pelafalan, tempo, dan intonasi penyampaian (hanya dinilai bila layanan analisis audio aktif).",
            weight: 20,
            scaleMax: 100,
            indicators: [
              "Pelafalan tidak jelas sehingga pesan sulit ditangkap.",
              "Tempo terlalu cepat/lambat atau intonasi datar.",
              "Pelafalan cukup jelas dengan tempo yang nyaman diikuti.",
              "Artikulasi sangat jelas, tempo terjaga, dan intonasi mendukung penekanan poin.",
            ],
            goodExample:
              "Berbicara dengan volume stabil, jeda singkat antarpoin, dan penekanan suara pada kesimpulan utama.",
            howAiEvaluates:
              "Hanya dinilai ketika provider AI mendukung analisis audio langsung. Pada mode transkrip teks (seperti Groq Whisper), bobot komponen ini tidak dikarang dan dinormalisasi secara adil dari 3 kriteria aktif lainnya.",
          },
        ],
        aiReference: {
          expectedAnswer:
            "Presentasi lisan terstruktur (masalah → perspektif → kesimpulan), jelas, lancar, dan konsisten maknanya dengan jawaban tertulis Stage 1 & Stage 2.",
          keyPoints: [
            "Alur presentasi runtut dari pembuka sampai kesimpulan",
            "Gagasan jelas dan mudah dipahami pendengar",
            "Selaras maknanya dengan analisis Stage 1 & Stage 2",
          ],
          acceptableAlternatives: [
            "Gaya penyampaian natural seperti bercerita ke teman maupun formal sama-sama diterima selama jelas dan konsisten.",
          ],
          evaluationInstructions:
            "Bandingkan makna transkrip dengan jawaban tertulis Stage 1 & 2. Jangan mengarang nilai artikulasi jika hanya menerima transkrip teks.",
          scoringGuidelines:
            "0-39: tidak relevan/terlalu singkat; 40-69: ide ada namun kurang runtut atau kurang konsisten; 70-84: jelas, runtut, dan konsisten; 85-100: sangat terstruktur, jernih, dan selaras utuh.",
        },
      },
    },
  };
}
