import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { z } from "zod";
import type { ContentAssessmentConfig, RubricCriterionConfig } from "./assessment-config";
import type { ScoringConfigurationRecord } from "./scoring-config";
import { toRubricCriteria } from "./scoring-config";
import type {
  CompetencyAssessmentResult,
  CriterionEvaluationItem,
} from "./types";

const AUDIO_UPLOAD_DIR =
  process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "scrolio", "uploads", "audio")
    : path.join(process.cwd(), "data", "uploads", "audio");
export const MAX_AUDIO_BYTES = 12 * 1024 * 1024; // 12 MB
export const MAX_AUDIO_DURATION_SEC = 360; // 6 minutes
export const MAX_ANSWER_CHARS = 2500;

export class AiAssessmentError extends Error {
  code:
    | "AI_NOT_CONFIGURED"
    | "INVALID_INPUT"
    | "AI_PROVIDER_ERROR"
    | "INVALID_AI_OUTPUT"
    | "AUDIO_INVALID";
  httpStatus: number;

  constructor(
    code: AiAssessmentError["code"],
    message: string,
    httpStatus = 500
  ) {
    super(message);
    this.name = "AiAssessmentError";
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export interface TokenUsageStats {
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
}

function safeTruncatedString(maxLen: number) {
  return z
    .string()
    .nullable()
    .optional()
    .transform((v) => (v ?? "").trim().slice(0, maxLen));
}

const aiCriterionSchema = z.object({
  name: z.string().trim().min(1).max(200),
  score: z.coerce.number().min(0).max(100),
  reason: z
    .string()
    .nullable()
    .optional()
    .transform((v) => {
      const s = (v ?? "").trim();
      return s.length > 0 ? s.slice(0, 260) : "Evaluasi berdasarkan rubrik.";
    }),
  evidence: safeTruncatedString(260),
  missing: safeTruncatedString(260),
});

const aiCompetencySchema = z.object({
  score: z.coerce.number().min(0).max(100),
  criteria: z.array(aiCriterionSchema).min(1).max(10),
  feedback: z
    .string()
    .nullable()
    .optional()
    .transform((v) => {
      const s = (v ?? "").trim();
      return s.length > 0 ? s.slice(0, 320) : "Evaluasi selesai.";
    }),
});

const batchWrittenOutputSchema = z.object({
  understanding: aiCompetencySchema,
  analyzing: aiCompetencySchema,
});

const speakingOutputSchema = z.object({
  transcript: z
    .string()
    .nullable()
    .optional()
    .transform((v) => (v ? v.trim().slice(0, 8000) : undefined)),
  speaking: aiCompetencySchema,
});

/**
 * Recomputes final competency score strictly from Admin's weighted rubric on the backend
 * so AI arithmetic inaccuracies cannot inflate or distort XP.
 */
export function computeWeightedScore(
  rubric: RubricCriterionConfig[],
  aiCriteria: z.infer<typeof aiCriterionSchema>[],
  excludeCriterionIds: string[] = []
): { score: number; criteria: CriterionEvaluationItem[] } {
  const excluded = new Set(excludeCriterionIds);
  let weightedSum = 0;
  let activeWeightTotal = 0;

  const normalizedCriteria: CriterionEvaluationItem[] = rubric.map((r, idx) => {
    const matched =
      aiCriteria.find(
        (c) => c.name.trim().toLowerCase() === r.name.trim().toLowerCase()
      ) || aiCriteria[idx];

    if (excluded.has(r.id)) {
      return {
        name: r.name,
        weight: r.weight,
        score: 0,
        reason:
          "Analisis artikulasi audio belum tersedia pada mode transkrip teks (tidak dinilai secara artifisial).",
        evidence: "",
        missing: "Membutuhkan layanan analisis audio/multimodal.",
      };
    }

    const score = Math.max(
      0,
      Math.min(100, Math.round(matched?.score ?? 0))
    );
    weightedSum += score * r.weight;
    activeWeightTotal += r.weight;

    return {
      name: r.name,
      weight: r.weight,
      score,
      reason: matched?.reason?.trim() || "Evaluasi berdasarkan rubrik.",
      evidence: matched?.evidence?.trim() || "",
      missing: matched?.missing?.trim() || "",
    };
  });

  const finalScore =
    activeWeightTotal > 0
      ? Math.max(0, Math.min(100, Math.round(weightedSum / activeWeightTotal)))
      : 0;

  return { score: finalScore, criteria: normalizedCriteria };
}

export function getConfiguredAiProvider(): {
  provider: "groq" | "gemini" | "openai" | "none";
  model: string;
  supportsAcousticArticulation: boolean;
} {
  if (process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim().length > 0) {
    return {
      provider: "groq",
      model: process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b",
      supportsAcousticArticulation: false,
    };
  }
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0) {
    return {
      provider: "gemini",
      model: process.env.AI_MODEL?.trim() || "gemini-2.5-flash",
      supportsAcousticArticulation: true,
    };
  }
  if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim().length > 0) {
    return {
      provider: "openai",
      model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
      supportsAcousticArticulation: false,
    };
  }
  return {
    provider: "none",
    model: "unconfigured",
    supportsAcousticArticulation: false,
  };
}

/**
 * Safely persists uploaded Stage 3 audio outside public/ (not directly URL-accessible).
 */
export function saveChallengeAudioSafely(input: {
  sessionId: string;
  userId: string;
  buffer: Buffer;
  mimeType: string;
}): { filePath: string; sizeBytes: number; mimeType: string } {
  if (input.buffer.byteLength === 0) {
    throw new AiAssessmentError(
      "AUDIO_INVALID",
      "File rekaman audio kosong.",
      400
    );
  }
  if (input.buffer.byteLength > MAX_AUDIO_BYTES) {
    throw new AiAssessmentError(
      "AUDIO_INVALID",
      "Ukuran file audio melebihi batas maksimum 12 MB.",
      400
    );
  }

  const normalizedMime = input.mimeType.split(";")[0].trim().toLowerCase();
  const allowedMimes = new Set([
    "audio/webm",
    "video/webm",
    "audio/ogg",
    "audio/mp4",
    "video/mp4",
    "audio/mpeg",
    "audio/wav",
    "audio/x-wav",
  ]);
  if (!allowedMimes.has(normalizedMime)) {
    throw new AiAssessmentError(
      "AUDIO_INVALID",
      `Format audio tidak didukung (${normalizedMime}).`,
      400
    );
  }

  const ext = normalizedMime.includes("mp4")
    ? "mp4"
    : normalizedMime.includes("mpeg")
    ? "mp3"
    : normalizedMime.includes("wav")
    ? "wav"
    : normalizedMime.includes("ogg")
    ? "ogg"
    : "webm";

  const safeUser = input.userId.replace(/[^a-zA-Z0-9_-]/g, "");
  const safeSession = input.sessionId.replace(/[^a-zA-Z0-9_-]/g, "");
  const fileName = `${safeUser}_${safeSession}_${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const filePath = path.join(AUDIO_UPLOAD_DIR, fileName);

  try {
    fs.mkdirSync(AUDIO_UPLOAD_DIR, { recursive: true });
    fs.writeFileSync(filePath, input.buffer);
    return {
      filePath,
      sizeBytes: input.buffer.byteLength,
      mimeType: normalizedMime,
    };
  } catch {
    const fallbackDir = path.join(os.tmpdir(), "scrolio", "uploads", "audio");
    const fallbackPath = path.join(fallbackDir, fileName);
    try {
      fs.mkdirSync(fallbackDir, { recursive: true });
      fs.writeFileSync(fallbackPath, input.buffer);
      return {
        filePath: fallbackPath,
        sizeBytes: input.buffer.byteLength,
        mimeType: normalizedMime,
      };
    } catch {
      return {
        filePath: "in-memory",
        sizeBytes: input.buffer.byteLength,
        mimeType: normalizedMime,
      };
    }
  }
}

function stripJsonFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

// ============================================================================
// COMPACT REUSABLE PROMPTS (Part C — Token Optimization)
// ============================================================================

const WRITTEN_BATCH_SYSTEM_PROMPT = `Kamu adalah penilai akademik objektif Scrolio.
Evaluasi Stage 1 (Understanding Problems) dan Stage 2 (Analyzing Perspectives) sekaligus dalam SATU output JSON valid.
Aturan ketat:
1. Nilai kualitas pemahaman & penalaran berdasarkan acuan admin, key points, dan rubrik — BUKAN sekadar kecocokan kata kunci atau panjang teks.
2. Terima redaksi berbeda selama maknanya tepat. Jangan menyalahkan pendapat pribadi yang berbeda selama logis dan relevan.
3. Jangan gunakan opini pribadi AI. Setiap kriteria wajib menyertakan skor 0-100, alasan singkat (<=140 karakter), kutipan bukti singkat dari jawaban user, dan kekurangan singkat.
4. Feedback maksimal 200 karakter per kompetensi.
Balas HANYA JSON dengan skema:
{"understanding":{"score":0,"criteria":[{"name":"","score":0,"reason":"","evidence":"","missing":""}],"feedback":""},"analyzing":{"score":0,"criteria":[{"name":"","score":0,"reason":"","evidence":"","missing":""}],"feedback":""}}`;

function buildCompactWrittenBatchPayload(input: {
  contentTitle: string;
  contentContext: string;
  config: ContentAssessmentConfig;
  scoringConfig?: ScoringConfigurationRecord;
  answers: {
    stage1Q1: string;
    stage1Q2: string;
    stage2Q1: string;
    stage2Q2: string;
  };
}): string {
  const qById = new Map(input.config.questions.map((q) => [q.id, q]));
  const upCat = input.scoringConfig?.config.categories["understanding-problems"];
  const apCat = input.scoringConfig?.config.categories["analyzing-perspectives"];

  const upRubric = upCat
    ? toRubricCriteria(upCat)
    : input.config.rubrics["understanding-problems"];
  const apRubric = apCat
    ? toRubricCriteria(apCat)
    : input.config.rubrics["analyzing-perspectives"];

  const compact = {
    topic: input.contentTitle.slice(0, 160),
    context: input.contentContext.slice(0, 600),
    stage1: {
      rubric: upRubric.map((r) => ({
        name: r.name,
        w: r.weight,
        criteria: r.criteria,
      })),
      ...(upCat?.aiReference.evaluationInstructions
        ? { instructions: upCat.aiReference.evaluationInstructions.slice(0, 320) }
        : {}),
      ...(upCat?.aiReference.scoringGuidelines
        ? { guidelines: upCat.aiReference.scoringGuidelines.slice(0, 320) }
        : {}),
      q1: {
        q: qById.get("s1_q1")?.question || "",
        expected:
          qById.get("s1_q1")?.expectedAnswer ||
          upCat?.aiReference.expectedAnswer ||
          "",
        keyPoints:
          qById.get("s1_q1")?.keyPoints?.length
            ? qById.get("s1_q1")!.keyPoints
            : upCat?.aiReference.keyPoints || [],
        alt:
          qById.get("s1_q1")?.alternativeAnswers?.length
            ? qById.get("s1_q1")!.alternativeAnswers
            : upCat?.aiReference.acceptableAlternatives || [],
        userAnswer: input.answers.stage1Q1.slice(0, MAX_ANSWER_CHARS),
      },
      q2: {
        q: qById.get("s1_q2")?.question || "",
        expected:
          qById.get("s1_q2")?.expectedAnswer ||
          upCat?.aiReference.expectedAnswer ||
          "",
        keyPoints:
          qById.get("s1_q2")?.keyPoints?.length
            ? qById.get("s1_q2")!.keyPoints
            : upCat?.aiReference.keyPoints || [],
        alt:
          qById.get("s1_q2")?.alternativeAnswers?.length
            ? qById.get("s1_q2")!.alternativeAnswers
            : upCat?.aiReference.acceptableAlternatives || [],
        userAnswer: input.answers.stage1Q2.slice(0, MAX_ANSWER_CHARS),
      },
    },
    stage2: {
      rubric: apRubric.map((r) => ({
        name: r.name,
        w: r.weight,
        criteria: r.criteria,
      })),
      ...(apCat?.aiReference.evaluationInstructions
        ? { instructions: apCat.aiReference.evaluationInstructions.slice(0, 320) }
        : {}),
      ...(apCat?.aiReference.scoringGuidelines
        ? { guidelines: apCat.aiReference.scoringGuidelines.slice(0, 320) }
        : {}),
      q1: {
        q: qById.get("s2_q1")?.question || "",
        expected:
          qById.get("s2_q1")?.expectedAnswer ||
          apCat?.aiReference.expectedAnswer ||
          "",
        keyPoints:
          qById.get("s2_q1")?.keyPoints?.length
            ? qById.get("s2_q1")!.keyPoints
            : apCat?.aiReference.keyPoints || [],
        alt:
          qById.get("s2_q1")?.alternativeAnswers?.length
            ? qById.get("s2_q1")!.alternativeAnswers
            : apCat?.aiReference.acceptableAlternatives || [],
        userAnswer: input.answers.stage2Q1.slice(0, MAX_ANSWER_CHARS),
      },
      q2: {
        q: qById.get("s2_q2")?.question || "",
        expected:
          qById.get("s2_q2")?.expectedAnswer ||
          apCat?.aiReference.expectedAnswer ||
          "",
        keyPoints:
          qById.get("s2_q2")?.keyPoints?.length
            ? qById.get("s2_q2")!.keyPoints
            : apCat?.aiReference.keyPoints || [],
        alt:
          qById.get("s2_q2")?.alternativeAnswers?.length
            ? qById.get("s2_q2")!.alternativeAnswers
            : apCat?.aiReference.acceptableAlternatives || [],
        userAnswer: input.answers.stage2Q2.slice(0, MAX_ANSWER_CHARS),
      },
    },
  };

  return JSON.stringify(compact);
}

const SPEAKING_MULTIMODAL_SYSTEM_PROMPT = `Kamu adalah penilai Public Speaking Scrolio.
Transkripsikan audio presentasi pengguna secara akurat lalu evaluasi kompetensi Speaking berdasarkan rubrik admin dan keselarasan makna dengan ringkasan Stage 1 & 2.
Aturan ketat:
1. Konsistensi dinilai dari KESAMAAN MAKNA dengan jawaban tertulis Stage 1 & 2, bukan hafalan kata per kata.
2. Evaluasi artikulasi & penyampaian berdasarkan sinyal audio yang sebenarnya (kejelasan pelafalan, tempo, intonasi).
3. Setiap kriteria wajib memiliki skor 0-100, alasan singkat (<=140 karakter), bukti singkat, dan kekurangan singkat.
4. Feedback maksimal 200 karakter.
Balas HANYA JSON:
{"transcript":"","speaking":{"score":0,"criteria":[{"name":"","score":0,"reason":"","evidence":"","missing":""}],"feedback":""}}`;

const SPEAKING_TRANSCRIPT_ONLY_SYSTEM_PROMPT = `Kamu adalah penilai Public Speaking Scrolio.
Evaluasi transkrip presentasi pengguna berdasarkan rubrik admin (HANYA untuk kriteria berbasis teks: struktur, kejelasan/kelancaran teks, dan konsistensi makna dengan jawaban Stage 1 & 2).
JANGAN menilai atau mengarang skor artikulasi audio dari teks semata.
Setiap kriteria wajib memiliki skor 0-100, alasan singkat (<=140 karakter), bukti singkat, dan kekurangan singkat. Feedback maksimal 200 karakter.
Balas HANYA JSON:
{"speaking":{"score":0,"criteria":[{"name":"","score":0,"reason":"","evidence":"","missing":""}],"feedback":""}}`;

// ============================================================================
// PROVIDER CALLS (Gemini REST API & OpenAI REST API — Zero extra dependencies)
// ============================================================================

async function callGeminiJson(input: {
  apiKey: string;
  model: string;
  systemPrompt: string;
  userText: string;
  inlineAudio?: { mimeType: string; base64: string };
}): Promise<{ text: string; usage: TokenUsageStats }> {
  const parts: Record<string, unknown>[] = [{ text: input.userText }];
  if (input.inlineAudio) {
    parts.push({
      inline_data: {
        mime_type: input.inlineAudio.mimeType,
        data: input.inlineAudio.base64,
      },
    });
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    input.model
  )}:generateContent`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": input.apiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: input.systemPrompt }],
      },
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
        maxOutputTokens: 1200,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new AiAssessmentError(
      "AI_PROVIDER_ERROR",
      `Layanan Gemini gagal merespons (${res.status}). ${errText.slice(0, 180)}`,
      502
    );
  }

  const json = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
      totalTokenCount?: number;
    };
  };

  const text = json.candidates?.[0]?.content?.parts?.[0]?.text || "";
  if (!text) {
    throw new AiAssessmentError(
      "INVALID_AI_OUTPUT",
      "AI tidak mengembalikan output evaluasi.",
      502
    );
  }

  const promptTokens = Number(json.usageMetadata?.promptTokenCount || 0);
  const outputTokens = Number(json.usageMetadata?.candidatesTokenCount || 0);
  const totalTokens =
    Number(json.usageMetadata?.totalTokenCount || 0) ||
    promptTokens + outputTokens;

  return {
    text,
    usage: { promptTokens, outputTokens, totalTokens },
  };
}

async function callOpenAiCompatibleJson(input: {
  endpoint: string;
  providerLabel: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
  userText: string;
}): Promise<{ text: string; usage: TokenUsageStats }> {
  const isReasoningModel =
    input.model.includes("gpt-oss") || input.model.includes("qwen3");

  const payload: Record<string, unknown> = {
    model: input.model,
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: input.systemPrompt },
      { role: "user", content: input.userText },
    ],
  };

  if (isReasoningModel) {
    payload.max_completion_tokens = 2400;
    payload.reasoning_effort = "low";
  } else {
    payload.max_tokens = 1200;
  }

  const res = await fetch(input.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${input.apiKey}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new AiAssessmentError(
      "AI_PROVIDER_ERROR",
      `Layanan ${input.providerLabel} gagal merespons (${res.status}). ${errText.slice(0, 180)}`,
      502
    );
  }

  const json = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: {
      prompt_tokens?: number;
      completion_tokens?: number;
      total_tokens?: number;
    };
  };

  const text = json.choices?.[0]?.message?.content || "";
  if (!text) {
    throw new AiAssessmentError(
      "INVALID_AI_OUTPUT",
      "AI tidak mengembalikan output evaluasi.",
      502
    );
  }

  const promptTokens = Number(json.usage?.prompt_tokens || 0);
  const outputTokens = Number(json.usage?.completion_tokens || 0);
  return {
    text,
    usage: {
      promptTokens,
      outputTokens,
      totalTokens: Number(json.usage?.total_tokens || promptTokens + outputTokens),
    },
  };
}

async function transcribeWithWhisperEndpoint(input: {
  endpoint: string;
  sttModel: string;
  apiKey: string;
  buffer: Buffer;
  mimeType: string;
}): Promise<string> {
  const form = new FormData();
  const ext = input.mimeType.includes("mp4")
    ? "mp4"
    : input.mimeType.includes("ogg")
    ? "ogg"
    : input.mimeType.includes("wav")
    ? "wav"
    : input.mimeType.includes("mpeg")
    ? "mp3"
    : "webm";
  const blob = new Blob([new Uint8Array(input.buffer)], {
    type: input.mimeType,
  });
  form.append("file", blob, `speaking.${ext}`);
  form.append("model", input.sttModel);
  form.append("response_format", "json");

  const res = await fetch(input.endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
    },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new AiAssessmentError(
      "AI_PROVIDER_ERROR",
      `Speech-to-Text gagal memproses audio (${res.status}). ${errText.slice(0, 160)}`,
      502
    );
  }

  const data = (await res.json()) as { text?: string };
  return (data.text || "").trim();
}

// ============================================================================
// PUBLIC ASSESSMENT PIPELINE (2 Token-Optimized Calls Total per Challenge)
// ============================================================================

export interface FullChallengeAiEvaluationInput {
  contentTitle: string;
  contentContext: string;
  config: ContentAssessmentConfig;
  scoringConfig?: ScoringConfigurationRecord;
  answers: {
    stage1Q1: string;
    stage1Q2: string;
    stage2Q1: string;
    stage2Q2: string;
  };
  audio?: {
    buffer: Buffer;
    mimeType: string;
    durationSec: number;
  } | null;
  fallbackTranscript?: string;
}

export interface FullChallengeAiEvaluationOutput {
  results: CompetencyAssessmentResult[];
  transcript: string;
  modelUsed: string;
  tokenUsage: TokenUsageStats;
}

/**
 * Runs complete, strictly validated 2-call AI Assessment:
 *  - Call 1: Batch Stage 1 (Understanding) + Stage 2 (Analyzing)
 *  - Call 2: Stage 3 Speaking (STT + Multimodal Audio or Transcript-Only without fake articulation)
 */
export async function runFullChallengeAiAssessment(
  input: FullChallengeAiEvaluationInput
): Promise<FullChallengeAiEvaluationOutput> {
  // 1. Validate completeness before ever spending AI tokens
  const missingFields: string[] = [];
  if (input.answers.stage1Q1.trim().length < 5) missingFields.push("Stage 1 Pertanyaan 1");
  if (input.answers.stage1Q2.trim().length < 5) missingFields.push("Stage 1 Pertanyaan 2");
  if (input.answers.stage2Q1.trim().length < 5) missingFields.push("Stage 2 Pertanyaan 1");
  if (input.answers.stage2Q2.trim().length < 5) missingFields.push("Stage 2 Pertanyaan 2");

  if (missingFields.length > 0) {
    throw new AiAssessmentError(
      "INVALID_INPUT",
      `Lengkapi jawaban terlebih dahulu sebelum evaluasi AI (${missingFields.join(", ")}).`,
      400
    );
  }

  const providerInfo = getConfiguredAiProvider();
  if (providerInfo.provider === "none") {
    throw new AiAssessmentError(
      "AI_NOT_CONFIGURED",
      "Layanan AI Assessment belum dikonfigurasi. Tambahkan GROQ_API_KEY, GEMINI_API_KEY, atau OPENAI_API_KEY pada file .env.local di server, lalu klik Coba Lagi tanpa memotong energi tambahan.",
      503
    );
  }

  // 2. Call #1 — Single Batch Request for Stage 1 & Stage 2 (strictly driven by Published Scoring Configuration)
  const effectiveUpRubric = input.scoringConfig
    ? toRubricCriteria(
        input.scoringConfig.config.categories["understanding-problems"]
      )
    : input.config.rubrics["understanding-problems"];
  const effectiveApRubric = input.scoringConfig
    ? toRubricCriteria(
        input.scoringConfig.config.categories["analyzing-perspectives"]
      )
    : input.config.rubrics["analyzing-perspectives"];
  const effectiveSpRubric = input.scoringConfig
    ? toRubricCriteria(input.scoringConfig.config.categories.speaking)
    : input.config.rubrics.speaking;

  const writtenPayload = buildCompactWrittenBatchPayload({
    contentTitle: input.contentTitle,
    contentContext: input.contentContext,
    config: input.config,
    scoringConfig: input.scoringConfig,
    answers: input.answers,
  });

  const batchResponse =
    providerInfo.provider === "groq"
      ? await callOpenAiCompatibleJson({
          endpoint: "https://api.groq.com/openai/v1/chat/completions",
          providerLabel: "Groq",
          apiKey: process.env.GROQ_API_KEY!.trim(),
          model: providerInfo.model,
          systemPrompt: WRITTEN_BATCH_SYSTEM_PROMPT,
          userText: writtenPayload,
        })
      : providerInfo.provider === "gemini"
      ? await callGeminiJson({
          apiKey: process.env.GEMINI_API_KEY!.trim(),
          model: providerInfo.model,
          systemPrompt: WRITTEN_BATCH_SYSTEM_PROMPT,
          userText: writtenPayload,
        })
      : await callOpenAiCompatibleJson({
          endpoint: "https://api.openai.com/v1/chat/completions",
          providerLabel: "OpenAI",
          apiKey: process.env.OPENAI_API_KEY!.trim(),
          model: providerInfo.model,
          systemPrompt: WRITTEN_BATCH_SYSTEM_PROMPT,
          userText: writtenPayload,
        });

  let parsedBatchRaw: unknown;
  try {
    parsedBatchRaw = JSON.parse(stripJsonFences(batchResponse.text));
  } catch {
    throw new AiAssessmentError(
      "INVALID_AI_OUTPUT",
      "Format JSON hasil evaluasi Stage 1 & 2 tidak valid.",
      502
    );
  }

  const batchValidated = batchWrittenOutputSchema.safeParse(parsedBatchRaw);
  if (!batchValidated.success) {
    throw new AiAssessmentError(
      "INVALID_AI_OUTPUT",
      "Struktur skor evaluasi Stage 1 & 2 tidak memenuhi skema backend.",
      502
    );
  }

  const upWeighted = computeWeightedScore(
    effectiveUpRubric,
    batchValidated.data.understanding.criteria
  );
  const apWeighted = computeWeightedScore(
    effectiveApRubric,
    batchValidated.data.analyzing.criteria
  );

  // 3. Call #2 — Stage 3 Speaking (Audio Multimodal or Whisper STT + Transcript Consistency)
  const hasRealAudio = Boolean(input.audio && input.audio.buffer.byteLength > 0);
  const speakingQuestion = input.config.questions.find(
    (q) => q.id === "s3_speaking"
  );
  const spCat = input.scoringConfig?.config.categories.speaking;

  const writtenReferenceSummary = {
    topic: input.contentTitle.slice(0, 140),
    stage1Answers: [
      input.answers.stage1Q1.slice(0, 700),
      input.answers.stage1Q2.slice(0, 700),
    ],
    stage2Answers: [
      input.answers.stage2Q1.slice(0, 700),
      input.answers.stage2Q2.slice(0, 700),
    ],
    speakingPrompt: speakingQuestion?.question || "",
    expected:
      speakingQuestion?.expectedAnswer ||
      spCat?.aiReference.expectedAnswer ||
      "",
    keyPoints:
      speakingQuestion?.keyPoints?.length
        ? speakingQuestion.keyPoints
        : spCat?.aiReference.keyPoints || [],
    ...(spCat?.aiReference.evaluationInstructions
      ? { instructions: spCat.aiReference.evaluationInstructions.slice(0, 320) }
      : {}),
    ...(spCat?.aiReference.scoringGuidelines
      ? { guidelines: spCat.aiReference.scoringGuidelines.slice(0, 320) }
      : {}),
    audioDurationSec: input.audio?.durationSec || 0,
  };

  let transcript = (input.fallbackTranscript || "").trim();
  let articulationEvaluated = false;
  let speakingResponse: { text: string; usage: TokenUsageStats };

  if (providerInfo.provider === "gemini" && hasRealAudio && input.audio) {
    // Single multimodal Gemini call: real STT + real acoustic articulation + consistency check!
    articulationEvaluated = true;
    const payload = JSON.stringify({
      ...writtenReferenceSummary,
      rubric: effectiveSpRubric.map((r) => ({
        name: r.name,
        w: r.weight,
        criteria: r.criteria,
      })),
    });

    speakingResponse = await callGeminiJson({
      apiKey: process.env.GEMINI_API_KEY!.trim(),
      model: providerInfo.model,
      systemPrompt: SPEAKING_MULTIMODAL_SYSTEM_PROMPT,
      userText: payload,
      inlineAudio: {
        mimeType: input.audio.mimeType,
        base64: input.audio.buffer.toString("base64"),
      },
    });
  } else {
    // Groq Whisper or OpenAI Whisper STT when audio is uploaded, then transcript-only evaluation WITHOUT fake articulation!
    if (providerInfo.provider === "groq" && hasRealAudio && input.audio) {
      transcript = await transcribeWithWhisperEndpoint({
        endpoint: "https://api.groq.com/openai/v1/audio/transcriptions",
        sttModel:
          process.env.GROQ_STT_MODEL?.trim() || "whisper-large-v3-turbo",
        apiKey: process.env.GROQ_API_KEY!.trim(),
        buffer: input.audio.buffer,
        mimeType: input.audio.mimeType,
      });
    } else if (providerInfo.provider === "openai" && hasRealAudio && input.audio) {
      transcript = await transcribeWithWhisperEndpoint({
        endpoint: "https://api.openai.com/v1/audio/transcriptions",
        sttModel: process.env.OPENAI_STT_MODEL?.trim() || "whisper-1",
        apiKey: process.env.OPENAI_API_KEY!.trim(),
        buffer: input.audio.buffer,
        mimeType: input.audio.mimeType,
      });
    }

    if (!transcript || transcript.length < 5) {
      throw new AiAssessmentError(
        "AUDIO_INVALID",
        "Rekaman suara tidak terdeteksi atau transkrip terlalu singkat untuk dinilai. Rekam ulang presentasimu lalu coba lagi.",
        400
      );
    }

    const nonArticulationRubric = effectiveSpRubric.filter(
      (r) => r.id !== "sp_articulation"
    );
    const payload = JSON.stringify({
      ...writtenReferenceSummary,
      transcript: transcript.slice(0, 4000),
      rubric: nonArticulationRubric.map((r) => ({
        name: r.name,
        w: r.weight,
        criteria: r.criteria,
      })),
    });

    speakingResponse =
      providerInfo.provider === "groq"
        ? await callOpenAiCompatibleJson({
            endpoint: "https://api.groq.com/openai/v1/chat/completions",
            providerLabel: "Groq",
            apiKey: process.env.GROQ_API_KEY!.trim(),
            model: providerInfo.model,
            systemPrompt: SPEAKING_TRANSCRIPT_ONLY_SYSTEM_PROMPT,
            userText: payload,
          })
        : providerInfo.provider === "gemini"
        ? await callGeminiJson({
            apiKey: process.env.GEMINI_API_KEY!.trim(),
            model: providerInfo.model,
            systemPrompt: SPEAKING_TRANSCRIPT_ONLY_SYSTEM_PROMPT,
            userText: payload,
          })
        : await callOpenAiCompatibleJson({
            endpoint: "https://api.openai.com/v1/chat/completions",
            providerLabel: "OpenAI",
            apiKey: process.env.OPENAI_API_KEY!.trim(),
            model: providerInfo.model,
            systemPrompt: SPEAKING_TRANSCRIPT_ONLY_SYSTEM_PROMPT,
            userText: payload,
          });
  }

  let parsedSpeakingRaw: unknown;
  try {
    parsedSpeakingRaw = JSON.parse(stripJsonFences(speakingResponse.text));
  } catch {
    throw new AiAssessmentError(
      "INVALID_AI_OUTPUT",
      "Format JSON hasil evaluasi Speaking tidak valid.",
      502
    );
  }

  const speakingValidated = speakingOutputSchema.safeParse(parsedSpeakingRaw);
  if (!speakingValidated.success) {
    throw new AiAssessmentError(
      "INVALID_AI_OUTPUT",
      "Struktur skor evaluasi Speaking tidak memenuhi skema backend.",
      502
    );
  }

  if (speakingValidated.data.transcript) {
    transcript = speakingValidated.data.transcript.trim();
  }

  const spWeighted = computeWeightedScore(
    effectiveSpRubric,
    speakingValidated.data.speaking.criteria,
    articulationEvaluated ? [] : ["sp_articulation"]
  );

  const tokenUsage: TokenUsageStats = {
    promptTokens:
      batchResponse.usage.promptTokens + speakingResponse.usage.promptTokens,
    outputTokens:
      batchResponse.usage.outputTokens + speakingResponse.usage.outputTokens,
    totalTokens:
      batchResponse.usage.totalTokens + speakingResponse.usage.totalTokens,
  };

  return {
    results: [
      {
        competency: "understanding-problems",
        score: upWeighted.score,
        criteria: upWeighted.criteria,
        feedback: batchValidated.data.understanding.feedback.trim(),
      },
      {
        competency: "analyzing-perspectives",
        score: apWeighted.score,
        criteria: apWeighted.criteria,
        feedback: batchValidated.data.analyzing.feedback.trim(),
      },
      {
        competency: "speaking",
        score: spWeighted.score,
        criteria: spWeighted.criteria,
        feedback: speakingValidated.data.speaking.feedback.trim(),
        articulationEvaluated,
      },
    ],
    transcript,
    modelUsed: providerInfo.model,
    tokenUsage,
  };
}
