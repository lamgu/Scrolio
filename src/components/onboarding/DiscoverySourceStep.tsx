"use client";

import {
  ArrowLeft,
  BookOpen,
  GraduationCap,
  Loader2,
  Megaphone,
  MessageCircle,
  Search,
  Share2,
  Sparkles,
  Users,
} from "lucide-react";
import { DISCOVERY_SOURCE_OPTIONS } from "@/lib/onboarding";
import { AuthAlert } from "@/components/shared/auth/AuthAlert";
import type { DiscoverySource } from "@/lib/types";

interface DiscoverySourceStepProps {
  value: DiscoverySource | null;
  onChange: (source: DiscoverySource) => void;
  onBack: () => void;
  onContinue: () => void;
  totalSteps: number;
  currentStep: number;
  submitting: boolean;
  error: string | null;
}

const SOURCE_ICONS: Record<DiscoverySource, typeof Share2> = {
  "Social Media": Share2,
  "Friends or Family": Users,
  "School or University": GraduationCap,
  "Teacher or Lecturer": BookOpen,
  "Search Engine": Search,
  "Online Community": MessageCircle,
  Advertisement: Megaphone,
  Other: Sparkles,
};

export function DiscoverySourceStep({
  value,
  onChange,
  onBack,
  onContinue,
  totalSteps,
  currentStep,
  submitting,
  error,
}: DiscoverySourceStepProps) {
  return (
    <div
      style={{ fontFamily: "var(--font-onest), sans-serif" }}
      className="min-h-screen bg-pure-white flex flex-col justify-between px-4 py-6 sm:px-8 sm:py-10"
    >
      {/* Header: Back + Onboarding Progress Indicator */}
      <header className="w-full max-w-3xl mx-auto flex items-center gap-4">
        <button
          type="button"
          onClick={onBack}
          disabled={submitting}
          aria-label="Back"
          className="w-10 h-10 rounded-full border border-border-gray bg-pure-white hover:bg-light-gray flex items-center justify-center text-deep-charcoal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6258D9]/35 disabled:opacity-40"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div
          className="flex-1 flex items-center gap-2"
          aria-label="Onboarding progress"
        >
          {Array.from({ length: totalSteps }).map((_, idx) => {
            const isActive = idx === currentStep;
            const isDone = idx < currentStep;
            return (
              <div
                key={idx}
                className={`h-2.5 flex-1 rounded-full transition-colors duration-300 ${
                  isActive
                    ? "bg-[#6258D9]"
                    : isDone
                    ? "bg-[#AEE5CE]"
                    : "bg-[#EAEAF0]"
                }`}
              />
            );
          })}
        </div>
      </header>

      {/* Main Content: Title + 8 Choice Cards */}
      <main className="w-full max-w-3xl mx-auto my-auto py-8 flex flex-col items-center gap-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-deep-charcoal text-center tracking-tight">
          Where did you hear about Scrolio?
        </h1>

        {error && (
          <div className="w-full max-w-md">
            <AuthAlert variant="error" message={error} />
          </div>
        )}

        <div
          role="radiogroup"
          aria-label="Where did you hear about Scrolio?"
          className="w-full grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4"
        >
          {DISCOVERY_SOURCE_OPTIONS.map((option) => {
            const Icon = SOURCE_ICONS[option.value];
            const isSelected = value === option.value;

            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={submitting}
                onClick={() => onChange(option.value)}
                className={`group rounded-[20px] border-2 px-4 py-6 flex flex-col items-center justify-center gap-3 text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6258D9]/40 disabled:opacity-60 disabled:cursor-not-allowed ${
                  isSelected
                    ? "border-[#6258D9] bg-[#6258D9]/[0.06] scale-[1.03] shadow-soft"
                    : "border-[#EAEAF0] bg-pure-white hover:border-[#6258D9]/40 hover:bg-light-gray/40"
                }`}
              >
                <span
                  className={`w-11 h-11 rounded-[14px] flex items-center justify-center transition-colors ${
                    isSelected
                      ? "bg-[#6258D9]/12 text-[#6258D9]"
                      : "bg-light-gray text-deep-charcoal/80 group-hover:text-[#6258D9]"
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={2.1} />
                </span>
                <span
                  className={`text-sm font-semibold leading-snug ${
                    isSelected ? "text-[#6258D9]" : "text-deep-charcoal"
                  }`}
                >
                  {option.labelEn}
                </span>
              </button>
            );
          })}
        </div>
      </main>

      {/* Bottom Action: Continue Button */}
      <footer className="w-full max-w-3xl mx-auto pt-4 flex justify-center">
        <button
          type="button"
          disabled={!value || submitting}
          onClick={onContinue}
          className="w-full sm:w-auto sm:min-w-[240px] py-3.5 px-8 rounded-[16px] bg-[#6258D9] hover:bg-[#4F46BA] active:translate-y-[1px] text-pure-white font-bold text-sm border-b-2 border-[#4F46BA] inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6258D9]/40 focus-visible:ring-offset-2 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-[#6258D9] disabled:active:translate-y-0"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Continue</span>
            </>
          ) : (
            <span>Continue</span>
          )}
        </button>
      </footer>
    </div>
  );
}
