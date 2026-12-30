"use client";

import { AlertCircle, ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { AnswerTextarea } from "./AnswerTextarea";

interface QuestionCardProps {
  questionIndex: 1 | 2;
  prompt: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  accent: "indigo" | "coral";
  backLabel: string;
  continueLabel: string;
  onBack: () => void;
  onContinue: () => void;
  errorMessage?: string | null;
  isSubmitting?: boolean;
}

/**
 * Clean Question Body inside the unified physical Stage Card.
 */
export function QuestionCard({
  questionIndex,
  prompt,
  placeholder,
  value,
  onChange,
  accent,
  backLabel,
  continueLabel,
  onBack,
  onContinue,
  errorMessage,
  isSubmitting = false,
}: QuestionCardProps) {
  const dotActive =
    accent === "coral" ? "bg-secondary-coral w-6" : "bg-primary-indigo w-6";

  const primaryBtn =
    accent === "coral"
      ? "bg-secondary-coral hover:bg-secondary-coral-dark text-deep-charcoal border-secondary-coral-dark"
      : "bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white border-primary-indigo-dark";

  return (
    <div
      key={`question-${questionIndex}`}
      className="flex-1 min-h-0 flex flex-col gap-3 sm:gap-5 animate-question-in"
    >
      {/* Concise Prompt + Minimal 2-Dot Indicator */}
      <div
        data-tour="question-prompt"
        className="shrink-0 flex items-start justify-between gap-3 sm:gap-4 rounded-[12px] p-1 -m-1 cursor-pointer"
      >
        <label
          htmlFor={`challenge-q-${questionIndex}`}
          className="font-headline font-extrabold text-[15px] sm:text-xl text-deep-charcoal leading-snug block"
        >
          {prompt}
        </label>

        <div className="flex items-center gap-1.5 pt-1.5 sm:pt-2 shrink-0" aria-hidden="true">
          {[1, 2].map((i) => (
            <span
              key={i}
              className={`h-2 rounded-full transition-all duration-300 ${
                i === questionIndex ? dotActive : "w-2 bg-border-gray"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Answer Input — fills remaining card space on mobile so typing stays visible without page scroll */}
      <div data-tour="answer-input-area" className="flex-1 min-h-0 flex flex-col">
        <AnswerTextarea
          id={`challenge-q-${questionIndex}`}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          accent={accent}
        />
      </div>

      {/* Inline Validation / Save Error */}
      {errorMessage && (
        <div
          role="alert"
          className="shrink-0 rounded-[12px] sm:rounded-[14px] border border-secondary-coral/40 bg-secondary-soft px-3 sm:px-3.5 py-2 sm:py-2.5 flex items-start gap-2 text-xs font-medium text-deep-charcoal"
        >
          <AlertCircle className="w-4 h-4 text-secondary-coral-dark shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Navigation Buttons */}
      <div className="shrink-0 pt-0.5 sm:pt-1 flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-[14px] border border-border-gray bg-pure-white hover:bg-warm-cream text-sm font-headline font-bold text-deep-charcoal transition-colors disabled:opacity-55 disabled:cursor-not-allowed"
        >
          <ArrowLeft className="w-4 h-4 text-muted-ink" />
          <span>{backLabel}</span>
        </button>

        <button
          type="button"
          data-tour="question-continue-btn"
          disabled={isSubmitting}
          onClick={onContinue}
          className={`inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 rounded-[14px] font-headline font-extrabold text-sm border-b-4 active:translate-y-0.5 transition-all disabled:opacity-65 disabled:cursor-not-allowed ${primaryBtn}`}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Menyimpan...</span>
            </>
          ) : (
            <>
              <span>{continueLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
