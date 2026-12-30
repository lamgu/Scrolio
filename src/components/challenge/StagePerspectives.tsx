"use client";

import { Scale } from "lucide-react";
import {
  STAGE_2_CONFIG,
  type ChallengeAnswers,
} from "@/lib/challenge-config";
import { StageHeader } from "./StageHeader";
import { QuestionCard } from "./QuestionCard";
import type { ChallengeMascotState } from "./ChallengeMascot";
import { useLanguage } from "@/components/shared/LanguageProvider";

interface StagePerspectivesProps {
  questionIndex: 1 | 2;
  answers: ChallengeAnswers;
  customQuestions?: { prompt: string; placeholder: string }[];
  mascotState: ChallengeMascotState;
  onMascotSuccessComplete: () => void;
  errorMessage?: string | null;
  isSubmitting?: boolean;
  onChangeAnswer: (key: "stage2Q1" | "stage2Q2", value: string) => void;
  onChangeQuestion: (nextQuestion: 1 | 2) => void;
  onBackToStage1: () => void;
  onContinueToStage3: () => void;
}

export function StagePerspectives({
  questionIndex,
  answers,
  customQuestions,
  mascotState,
  onMascotSuccessComplete,
  errorMessage,
  isSubmitting = false,
  onChangeAnswer,
  onChangeQuestion,
  onBackToStage1,
  onContinueToStage3,
}: StagePerspectivesProps) {
  const { lang, tr } = useLanguage();
  const defaultEnQuestions = [
    {
      prompt: "How might different perspectives respond to that post?",
      placeholder: "From another perspective...",
    },
    {
      prompt: "What is your own opinion on that post, and why?",
      placeholder: "In my opinion...",
    },
  ];
  const activeQuestion =
    customQuestions?.[questionIndex - 1] ||
    (lang === "en"
      ? defaultEnQuestions[questionIndex - 1]
      : STAGE_2_CONFIG.questions[questionIndex - 1]);
  const answerKey = questionIndex === 1 ? "stage2Q1" : "stage2Q2";

  return (
    <div
      data-tour="stage2-card"
      className="flex-1 min-h-0 h-full sm:h-auto rounded-[22px] sm:rounded-[24px] border border-border-gray bg-pure-white shadow-card p-4 sm:p-7 flex flex-col gap-3 sm:gap-6 cursor-grab active:cursor-grabbing"
    >
      <StageHeader
        title={STAGE_2_CONFIG.title}
        infoTooltip={tr(
          STAGE_2_CONFIG.infoTooltip,
          "Look at the issue from multiple angles, weigh the reasons, and form your own view."
        )}
        icon={Scale}
        accent="yellow"
        challengeMascot="tilo"
        mascotAnimationState={mascotState}
        onMascotSuccessComplete={onMascotSuccessComplete}
      />

      <div className="flex-1 min-h-0 flex flex-col border-t border-border-gray/80 pt-3 sm:pt-5">
        <QuestionCard
          questionIndex={questionIndex}
          prompt={activeQuestion.prompt}
          placeholder={activeQuestion.placeholder}
          value={answers[answerKey]}
          onChange={(val) => onChangeAnswer(answerKey, val)}
          accent="coral"
          backLabel="Back"
          continueLabel={questionIndex === 1 ? "Continue" : "Next Stage"}
          errorMessage={errorMessage}
          isSubmitting={isSubmitting}
          onBack={() => {
            if (questionIndex === 1) {
              onBackToStage1();
            } else {
              onChangeQuestion(1);
            }
          }}
          onContinue={() => {
            if (questionIndex === 1) {
              onChangeQuestion(2);
            } else {
              onContinueToStage3();
            }
          }}
        />
      </div>
    </div>
  );
}
