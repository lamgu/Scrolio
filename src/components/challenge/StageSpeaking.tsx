"use client";

import { ArrowLeft, Mic } from "lucide-react";
import {
  STAGE_3_CONFIG,
  type ChallengeRecordingData,
} from "@/lib/challenge-config";
import { StageHeader } from "./StageHeader";
import { RecordingInterface } from "./RecordingInterface";
import { RecordingPreview } from "./RecordingPreview";

interface StageSpeakingProps {
  recording: ChallengeRecordingData | null;
  onRecordingComplete: (data: ChallengeRecordingData) => void;
  onRecordAgain: () => void;
  onBackToStage2: () => void;
  onFinishChallenge: () => void;
}

export function StageSpeaking({
  recording,
  onRecordingComplete,
  onRecordAgain,
  onBackToStage2,
  onFinishChallenge,
}: StageSpeakingProps) {
  return (
    <div className="flex flex-col gap-5">
      <StageHeader
        title={STAGE_3_CONFIG.title}
        infoTooltip={STAGE_3_CONFIG.infoTooltip}
        icon={Mic}
        accent="indigo"
        mascot="jupi"
      />

      {recording ? (
        <RecordingPreview
          recording={recording}
          onRecordAgain={onRecordAgain}
          onContinue={onFinishChallenge}
        />
      ) : (
        <RecordingInterface onRecordingComplete={onRecordingComplete} />
      )}

      <div>
        <button
          type="button"
          onClick={onBackToStage2}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[14px] border border-border-gray bg-pure-white hover:bg-warm-cream text-sm font-headline font-bold text-deep-charcoal transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-muted-ink" />
          <span>Back</span>
        </button>
      </div>
    </div>
  );
}
