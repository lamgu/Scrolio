"use client";

import { ArrowLeft, Mic } from "lucide-react";
import {
  STAGE_3_CONFIG,
  type ChallengeRecordingData,
} from "@/lib/challenge-config";
import { StageHeader } from "./StageHeader";
import { RecordingInterface } from "./RecordingInterface";
import { RecordingPreview } from "./RecordingPreview";
import type { ChallengeMascotState } from "./ChallengeMascot";
import { useLanguage } from "@/components/shared/LanguageProvider";

interface StageSpeakingProps {
  recording: ChallengeRecordingData | null;
  mascotState: ChallengeMascotState;
  onMascotSuccessComplete: () => void;
  onInteractionStateChange?: (interacting: boolean) => void;
  onRecorderStateChange?: (state: "idle" | "recording" | "paused") => void;
  onMicMenuOpenChange?: (open: boolean) => void;
  isSubmitting?: boolean;
  onRecordingComplete: (data: ChallengeRecordingData) => void;
  onRecordAgain: () => void;
  onBackToStage2: () => void;
  onFinishChallenge: () => void;
}

export function StageSpeaking({
  recording,
  mascotState,
  onMascotSuccessComplete,
  onInteractionStateChange,
  onRecorderStateChange,
  onMicMenuOpenChange,
  isSubmitting = false,
  onRecordingComplete,
  onRecordAgain,
  onBackToStage2,
  onFinishChallenge,
}: StageSpeakingProps) {
  const { tr } = useLanguage();
  return (
    <div data-tour="stage3-card" className="flex-1 min-h-0 flex flex-col gap-3 sm:gap-5">
      <StageHeader
        title={STAGE_3_CONFIG.title}
        infoTooltip={tr(
          STAGE_3_CONFIG.infoTooltip,
          "Express your understanding, the perspectives you considered, and your own conclusion aloud."
        )}
        icon={Mic}
        accent="coral"
        challengeMascot="bibi"
        mascotAnimationState={mascotState}
        onMascotSuccessComplete={onMascotSuccessComplete}
      />

      {recording ? (
        <RecordingPreview
          recording={recording}
          isSubmitting={isSubmitting}
          onRecordAgain={onRecordAgain}
          onContinue={onFinishChallenge}
        />
      ) : (
        <RecordingInterface
          onRecordingComplete={onRecordingComplete}
          onInteractionStateChange={onInteractionStateChange}
          onRecorderStateChange={onRecorderStateChange}
          onMicMenuOpenChange={onMicMenuOpenChange}
        />
      )}

      <div className="shrink-0">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onBackToStage2}
          className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-[14px] border border-border-gray bg-pure-white hover:bg-warm-cream text-sm font-headline font-bold text-deep-charcoal transition-colors disabled:opacity-55 disabled:cursor-not-allowed"
        >
          <ArrowLeft className="w-4 h-4 text-muted-ink" />
          <span>Back</span>
        </button>
      </div>
    </div>
  );
}
