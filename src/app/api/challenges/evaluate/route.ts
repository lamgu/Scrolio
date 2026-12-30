import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import {
  claimSessionForEvaluation,
  completeChallengeAndAwardXp,
  getContentAssessmentConfig,
  getContentById,
  getDefaultDemoUser,
  getPublishedScoringConfig,
  getSessionAssessmentResults,
  getUserEnergyState,
  markSessionEvaluationFailed,
  persistAssessmentResultsAndComplete,
} from "@/lib/db";
import {
  AiAssessmentError,
  MAX_ANSWER_CHARS,
  MAX_AUDIO_DURATION_SEC,
  runFullChallengeAiAssessment,
  saveChallengeAudioSafely,
} from "@/lib/ai-assessment";
import { checkUserRateLimit } from "@/lib/rate-limit";
import type { LearningMapId } from "@/lib/progression";
import type { MainUserLevel } from "@/lib/types";

export const dynamic = "force-dynamic";

const evalMetaSchema = z.object({
  sessionId: z.string().trim().min(1),
  challengeId: z.string().trim().min(1),
  idempotencyKey: z.string().trim().min(6).max(120),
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
    stage1Sec: z.coerce.number().int().min(0).max(7200),
    stage2Sec: z.coerce.number().int().min(0).max(7200),
    stage3Sec: z.coerce.number().int().min(0).max(7200),
  }),
  answers: z.object({
    stage1Q1: z.string().max(MAX_ANSWER_CHARS),
    stage1Q2: z.string().max(MAX_ANSWER_CHARS),
    stage2Q1: z.string().max(MAX_ANSWER_CHARS),
    stage2Q2: z.string().max(MAX_ANSWER_CHARS),
  }),
  recordingDurationSec: z.coerce
    .number()
    .int()
    .min(0)
    .max(MAX_AUDIO_DURATION_SEC)
    .default(0),
  fallbackTranscript: z.string().max(5000).optional(),
});

export async function POST(request: Request) {
  const user = (await getCurrentUser()) || await getDefaultDemoUser();
  if (!user) {
    return NextResponse.json(
      { error: "Autentikasi diperlukan." },
      { status: 401 }
    );
  }

  // 1. Backend per-user rate limit protecting AI token cost
  const rl = checkUserRateLimit({
    key: `eval:${user.id}`,
    maxRequests: 6,
    windowMs: 5 * 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      {
        code: "RATE_LIMITED",
        error: `Terlalu banyak permintaan evaluasi. Coba lagi dalam ${rl.retryAfterSeconds} detik.`,
        canRetry: true,
        canRefund: false,
      },
      { status: 429 }
    );
  }

  // 2. Parse multipart/form-data (with audio file) OR JSON payload
  let rawMeta: unknown;
  let uploadedAudio: { buffer: Buffer; mimeType: string } | null = null;

  const contentType = request.headers.get("content-type") || "";
  try {
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const metaRaw = form.get("meta");
      if (typeof metaRaw !== "string") {
        return NextResponse.json(
          { error: "Metadata evaluasi tidak ditemukan." },
          { status: 400 }
        );
      }
      rawMeta = JSON.parse(metaRaw);
      const audioFile = form.get("audio");
      if (audioFile instanceof File && audioFile.size > 0) {
        const ab = await audioFile.arrayBuffer();
        uploadedAudio = {
          buffer: Buffer.from(ab),
          mimeType: audioFile.type || "audio/webm",
        };
      }
    } else {
      rawMeta = await request.json();
    }
  } catch {
    return NextResponse.json(
      { error: "Format payload evaluasi tidak valid." },
      { status: 400 }
    );
  }

  const parsed = evalMetaSchema.safeParse(rawMeta);
  if (!parsed.success) {
    return NextResponse.json(
      {
        code: "INVALID_INPUT",
        error:
          parsed.error.issues[0]?.message ||
          "Data jawaban atau durasi challenge tidak valid.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const content = await getContentById(data.challengeId, true);
  if (!content) {
    return NextResponse.json(
      { error: "Konten challenge tidak ditemukan atau belum dipublikasikan." },
      { status: 404 }
    );
  }

  // 3. Validate input completeness BEFORE locking/calling AI
  if (
    data.answers.stage1Q1.trim().length < 5 ||
    data.answers.stage1Q2.trim().length < 5 ||
    data.answers.stage2Q1.trim().length < 5 ||
    data.answers.stage2Q2.trim().length < 5
  ) {
    return NextResponse.json(
      {
        code: "INVALID_INPUT",
        error:
          "Pastikan seluruh pertanyaan pada Stage 1 dan Stage 2 telah dijawab dengan lengkap sebelum evaluasi AI.",
        canRetry: false,
        canRefund: false,
      },
      { status: 400 }
    );
  }

  // 4. Save audio safely outside public/ if uploaded
  let savedAudioMeta: Record<string, unknown> = {};
  if (uploadedAudio) {
    try {
      const saved = saveChallengeAudioSafely({
        sessionId: data.sessionId,
        userId: user.id,
        buffer: uploadedAudio.buffer,
        mimeType: uploadedAudio.mimeType,
      });
      savedAudioMeta = {
        filePath: saved.filePath,
        sizeBytes: saved.sizeBytes,
        mimeType: saved.mimeType,
      };
    } catch (err) {
      if (err instanceof AiAssessmentError) {
        return NextResponse.json(
          { code: err.code, error: err.message, canRetry: true, canRefund: false },
          { status: err.httpStatus }
        );
      }
      return NextResponse.json(
        { error: "Gagal menyimpan file rekaman audio." },
        { status: 400 }
      );
    }
  }

  // 5. Atomic evaluation lock & ownership verification
  const claim = await claimSessionForEvaluation({
    sessionId: data.sessionId,
    userId: user.id,
    idempotencyKey: data.idempotencyKey,
    stageDurations: data.stageDurations,
    answers: data.answers,
    audioDurationSec: data.recordingDurationSec,
    audioMeta: savedAudioMeta,
  });

  if (claim.state === "not_found") {
    return NextResponse.json(
      {
        error:
          "Sesi challenge tidak ditemukan atau bukan milik akun kamu.",
      },
      { status: 403 }
    );
  }

  if (claim.state === "already_processing") {
    return NextResponse.json(
      {
        code: "ALREADY_PROCESSING",
        error: "Evaluasi AI untuk challenge ini sedang diproses. Mohon tunggu sebentar.",
      },
      { status: 409 }
    );
  }

  // Short-circuit if ALREADY completed -> ZERO duplicate AI calls, ZERO duplicate XP!
  if (claim.state === "already_completed") {
    const cachedResults = await getSessionAssessmentResults(data.sessionId);
    const completion = await completeChallengeAndAwardXp({
      userId: user.id,
      challengeId: content.id,
      attemptToken: `session_${data.sessionId}`,
      nodeId: data.nodeId,
      mapId: data.mapId as LearningMapId | undefined,
      selectedLevel: data.selectedLevel as MainUserLevel,
      stageDurations: data.stageDurations,
      answers: data.answers,
      recordingDurationSec: data.recordingDurationSec,
    });
    return NextResponse.json(
      {
        ...completion,
        assessmentResults: cachedResults,
        transcript: claim.session.transcript,
        tokenUsage: { promptTokens: 0, outputTokens: 0, totalTokens: 0 },
        energy: await getUserEnergyState(user.id),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  // 6. Execute Token-Optimized 2-Call AI Assessment using authoritative PUBLISHED Scoring Configuration
  try {
    const assessmentConfig = await getContentAssessmentConfig(content.id);
    const publishedScoringConfig = await getPublishedScoringConfig();
    const aiOutput = await runFullChallengeAiAssessment({
      contentTitle: content.title,
      contentContext: content.context,
      config: assessmentConfig,
      scoringConfig: publishedScoringConfig,
      answers: data.answers,
      audio: uploadedAudio
        ? {
            buffer: uploadedAudio.buffer,
            mimeType: uploadedAudio.mimeType,
            durationSec: data.recordingDurationSec,
          }
        : null,
      fallbackTranscript: data.fallbackTranscript,
    });

    const finalPayload = await persistAssessmentResultsAndComplete({
      sessionId: data.sessionId,
      userId: user.id,
      challengeId: content.id,
      nodeId: data.nodeId,
      mapId: data.mapId as LearningMapId | undefined,
      selectedLevel: data.selectedLevel as MainUserLevel,
      stageDurations: data.stageDurations,
      answers: data.answers,
      recordingDurationSec: data.recordingDurationSec,
      transcript: aiOutput.transcript,
      modelUsed: aiOutput.modelUsed,
      scoringConfigVersionId: publishedScoringConfig.id,
      scoringConfigVersionNumber: publishedScoringConfig.versionNumber,
      results: aiOutput.results,
      tokenUsage: aiOutput.tokenUsage,
    });

    return NextResponse.json(finalPayload, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Evaluasi AI gagal diproses karena kendala teknis.";
    const code =
      err instanceof AiAssessmentError ? err.code : "AI_PROVIDER_ERROR";
    const status =
      err instanceof AiAssessmentError ? err.httpStatus : 502;

    // Mark session failed so user can safely retry OR request technical refund without losing answers/energy
    await markSessionEvaluationFailed({
      sessionId: data.sessionId,
      userId: user.id,
      errorMessage: message,
    });

    return NextResponse.json(
      {
        code,
        error: message,
        sessionId: data.sessionId,
        canRetry: true,
        canRefund: code === "AI_NOT_CONFIGURED" || code === "AI_PROVIDER_ERROR" || code === "INVALID_AI_OUTPUT",
        energy: await getUserEnergyState(user.id),
      },
      { status, headers: { "Cache-Control": "no-store" } }
    );
  }
}
