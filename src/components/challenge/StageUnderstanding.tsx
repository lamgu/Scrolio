"use client";

import { Lightbulb } from "lucide-react";
import {
  STAGE_1_CONFIG,
  type ChallengeAnswers,
} from "@/lib/challenge-config";
import { StageHeader } from "./StageHeader";
import { QuestionCard } from "./QuestionCard";

interface StageUnderstandingProps {
  questionIndex: 1 | 2;
  answers: ChallengeAnswers;
  customQuestions?: { prompt: string; placeholder: string }[];
  onChangeAnswer: (key: "stage1Q1" | "stage1Q2", value: string) => void;
  onChangeQuestion: (nextQuestion: 1 | 2) => void;
  onBackToReady: () => void;
  onContinueToStage2: () => void;
}

export function StageUnderstanding({
  questionIndex,
  answers,
  customQuestions,
  onChangeAnswer,
  onChangeQuestion,
  onBackToReady,
  onContinueToStage2,
}: StageUnderstandingProps) {
  const activeQuestion =
    customQuestions?.[questionIndex - 1] ||
    STAGE_1_CONFIG.questions[questionIndex - 1];
  const answerKey = questionIndex === 1 ? "stage1Q1" : "stage1Q2";

  return (
    <div className="rounded-[24px] border border-border-gray bg-pure-white shadow-card p-5 sm:p-7 flex flex-col gap-6 cursor-grab active:cursor-grabbing">
      <StageHeader
        title={STAGE_1_CONFIG.title}
        infoTooltip={STAGE_1_CONFIG.infoTooltip}
        icon={Lightbulb}
        accent="yellow"
        mascot="tilo"
      />

      <div className="border-t border-border-gray/80 pt-5">
        <QuestionCard
          questionIndex={questionIndex}
          prompt={activeQuestion.prompt}
          placeholder={activeQuestion.placeholder}
          value={answers[answerKey]}
          onChange={(val) => onChangeAnswer(answerKey, val)}
          accent="indigo"
          backLabel="Back"
          continueLabel={questionIndex === 1 ? "Continue" : "Next Stage"}
          onBack={() => {
            if (questionIndex === 1) {
              onBackToReady();
            } else {
              onChangeQuestion(1);
            }
          }}
          onContinue={() => {
            if (questionIndex === 1) {
              onChangeQuestion(2);
            } else {
              onContinueToStage2();
            }
          }}
        />
      </div>
    </div>
  );
}
