"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import type { ChallengeRecordingData } from "@/lib/challenge-config";

interface RecordingPreviewProps {
  recording: ChallengeRecordingData;
  isSubmitting?: boolean;
  onRecordAgain: () => void;
  onContinue: () => void;
}

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function RecordingPreview({
  recording,
  isSubmitting = false,
  onRecordAgain,
  onContinue,
}: RecordingPreviewProps) {
  const [mockPlaying, setMockPlaying] = useState(false);
  const [mockTime, setMockTime] = useState(0);
  const duration = Math.max(1, recording.durationSeconds);

  useEffect(() => {
    if (!recording.isMock || !mockPlaying) return;
    const id = window.setInterval(() => {
      setMockTime((prev) => {
        if (prev + 0.2 >= duration) {
          setMockPlaying(false);
          return 0;
        }
        return prev + 0.2;
      });
    }, 200);
    return () => window.clearInterval(id);
  }, [recording.isMock, mockPlaying, duration]);

  const progressPct = Math.min(100, Math.round((mockTime / duration) * 100));

  return (
    <div className="rounded-[24px] border border-border-gray bg-pure-white shadow-card p-4 sm:p-5 flex flex-col gap-5 animate-question-in">
      {/* Recorded Video / Audio Preview */}
      {!recording.isMock && recording.mediaUrl && recording.hasVideo ? (
        <div className="w-full aspect-video rounded-[20px] overflow-hidden bg-deep-charcoal">
          <video
            src={recording.mediaUrl}
            controls
            playsInline
            className="w-full h-full object-cover"
          />
        </div>
      ) : !recording.isMock && recording.mediaUrl ? (
        <div className="rounded-[20px] border border-border-gray bg-warm-cream p-5">
          <audio src={recording.mediaUrl} controls className="w-full" />
        </div>
      ) : (
        <div className="rounded-[20px] border border-border-gray bg-warm-cream p-5 flex items-center gap-4">
          <button
            type="button"
            onClick={() => setMockPlaying((p) => !p)}
            aria-label={mockPlaying ? "Jeda" : "Putar"}
            className="w-12 h-12 rounded-full bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white flex items-center justify-center shrink-0 transition-colors"
          >
            {mockPlaying ? (
              <Pause className="w-5 h-5 fill-pure-white" />
            ) : (
              <Play className="w-5 h-5 fill-pure-white ml-0.5" />
            )}
          </button>

          <div className="flex-1 flex flex-col gap-2">
            <div className="w-full h-2.5 rounded-full bg-pure-white border border-border-gray overflow-hidden">
              <div
                className="h-full rounded-full bg-primary-indigo transition-all duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="font-mono text-xs font-semibold text-muted-ink tabular-nums">
              {formatSeconds(mockTime)} / {formatSeconds(duration)}
            </span>
          </div>
        </div>
      )}

      {/* Voice Detection Feedback Banner */}
      {recording.voiceDetected === false ? (
        <div className="rounded-[14px] border border-secondary-coral/40 bg-secondary-soft px-3.5 py-2.5 flex items-start gap-2 text-xs text-deep-charcoal">
          <AlertCircle className="w-4 h-4 text-secondary-coral-dark shrink-0 mt-0.5" />
          <span>
            Suara tidak terdeteksi selama rekaman. Klik <strong>Record Again</strong> lalu pilih perangkat mikrofon yang aktif.
          </span>
        </div>
      ) : recording.voiceDetected === true ? (
        <div className="rounded-[14px] border border-mint-accent bg-tertiary-soft/75 px-3.5 py-2 flex items-center gap-2 text-xs font-semibold text-mint-dark">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span className="truncate">
            Audio terekam jelas{recording.selectedMicLabel ? ` (${recording.selectedMicLabel})` : ""}
          </span>
        </div>
      ) : null}

      {/* Action Buttons */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onRecordAgain}
          className="inline-flex items-center gap-2 px-4 py-3 rounded-[14px] border border-border-gray bg-pure-white hover:bg-warm-cream text-sm font-headline font-bold text-deep-charcoal transition-colors disabled:opacity-55 disabled:cursor-not-allowed"
        >
          <RotateCcw className="w-4 h-4 text-muted-ink" />
          <span>Record Again</span>
        </button>

        <button
          type="button"
          disabled={isSubmitting}
          onClick={onContinue}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-[14px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-sm border-b-4 border-primary-indigo-dark active:translate-y-0.5 transition-all disabled:opacity-65 disabled:cursor-not-allowed"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Menilai...</span>
            </>
          ) : (
            <>
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
