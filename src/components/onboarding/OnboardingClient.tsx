"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Clock,
  Flame,
  GraduationCap,
  Hourglass,
  Loader2,
  Megaphone,
  MessageCircle,
  Search,
  Share2,
  Sparkles,
  Timer,
  Users,
} from "lucide-react";
import {
  DISCOVERY_SOURCE_OPTIONS,
  LANGUAGE_OPTIONS,
  SOCIAL_DURATION_OPTIONS,
  SOCIAL_MEDIA_OPTIONS,
} from "@/lib/onboarding";
import { LanguageFlagCircle } from "@/components/shared/LanguageFlags";
import { useLanguage } from "@/components/shared/LanguageProvider";
import { AuthAlert } from "@/components/shared/auth/AuthAlert";
import {
  ChallengeMascot,
  type ChallengeMascotName,
  type ChallengeMascotState,
} from "@/components/challenge/ChallengeMascot";
import { soundManager } from "@/lib/sound";
import type {
  AppLanguage,
  DiscoverySource,
  SocialMediaDuration,
  SocialMediaPlatform,
} from "@/lib/types";

interface OnboardingClientProps {
  initialNickname: string;
  initialLanguage: AppLanguage;
}

const TOTAL_STEPS = 5;

const STEP_MASCOTS: readonly ChallengeMascotName[] = [
  "jupi",
  "tilo",
  "bibi",
  "jupi",
  "tilo",
] as const;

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

const DURATION_ICONS: Record<SocialMediaDuration, typeof Clock> = {
  "< 1 hour": Timer,
  "1 - 2 hours": Clock,
  "3 - 4 hours": Hourglass,
  "> 4 hours": Flame,
};

function SocialPlatformIcon({
  platform,
  className = "w-5 h-5",
}: {
  platform: SocialMediaPlatform;
  className?: string;
}) {
  switch (platform) {
    case "Instagram":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
          <circle cx="12" cy="12" r="4.2" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "TikTok":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
        </svg>
      );
    case "Twitter":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M4 4l16 16M20 4L4 20" />
        </svg>
      );
    case "Threads":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" />
        </svg>
      );
  }
}

export function OnboardingClient({
  initialNickname,
  initialLanguage,
}: OnboardingClientProps) {
  const router = useRouter();
  const { lang, setLang, t } = useLanguage();

  const [stepIndex, setStepIndex] = useState(0);
  const [nickname, setNickname] = useState(
    initialNickname && !initialNickname.includes("@") ? initialNickname : ""
  );
  const [selectedLanguage, setSelectedLanguage] = useState<AppLanguage | null>(
    initialLanguage || lang
  );
  const [selectedSocials, setSelectedSocials] = useState<SocialMediaPlatform[]>(
    []
  );
  const [selectedDuration, setSelectedDuration] =
    useState<SocialMediaDuration | null>(null);
  const [discoverySource, setDiscoverySource] =
    useState<DiscoverySource | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mascotState, setMascotState] = useState<ChallengeMascotState>("idle");
  const pendingActionRef = useRef<
    { type: "next"; nextStep: number } | { type: "redirect"; to: string } | null
  >(null);

  const activeLang: AppLanguage = selectedLanguage ?? lang;
  const activeMascot: ChallengeMascotName = STEP_MASCOTS[stepIndex] ?? "jupi";
  const isAnimatingSuccess = mascotState === "success";
  const isBusy = submitting || isAnimatingSuccess;

  const handleMascotSuccessComplete = useCallback(() => {
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    if (!action) {
      setMascotState("idle");
      return;
    }

    if (action.type === "next") {
      setStepIndex(action.nextStep);
      setMascotState("idle");
    } else if (action.type === "redirect") {
      router.push(action.to);
      router.refresh();
    }
  }, [router]);

  function toggleSocial(platform: SocialMediaPlatform) {
    setError(null);
    setSelectedSocials((prev) =>
      prev.includes(platform)
        ? prev.filter((item) => item !== platform)
        : [...prev, platform]
    );
  }

  function handleSelectLanguage(nextLang: AppLanguage) {
    setError(null);
    setSelectedLanguage(nextLang);
    setLang(nextLang);
  }

  const canContinue = (() => {
    switch (stepIndex) {
      case 0:
        return nickname.trim().length >= 2;
      case 1:
        return selectedLanguage !== null;
      case 2:
        return selectedSocials.length > 0;
      case 3:
        return selectedDuration !== null;
      case 4:
        return discoverySource !== null;
      default:
        return false;
    }
  })();

  async function handleCompleteOnboarding() {
    if (isBusy || !canContinue) return;
    setError(null);
    setSubmitting(true);
    soundManager.unlockFromGesture();

    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          completed: true,
          display_name: nickname.trim(),
          preferred_language: activeLang,
          favorite_social_media: selectedSocials,
          daily_social_media_duration: selectedDuration ?? undefined,
          discovery_source: discoverySource ?? undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error ||
            (activeLang === "en"
              ? "Failed to save onboarding answers."
              : "Gagal menyimpan data onboarding.")
        );
        return;
      }

      setLang(activeLang);
      soundManager.play("stageComplete");
      pendingActionRef.current = {
        type: "redirect",
        to: data.redirectTo || "/",
      };
      setMascotState("success");
    } catch {
      setError(
        activeLang === "en"
          ? "Could not connect to server. Please try again."
          : "Tidak dapat terhubung ke server. Silakan coba lagi."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleContinueClick() {
    if (!canContinue || isBusy) return;
    setError(null);
    soundManager.unlockFromGesture();
    if (stepIndex < TOTAL_STEPS - 1) {
      soundManager.play("stageComplete");
      pendingActionRef.current = {
        type: "next",
        nextStep: stepIndex + 1,
      };
      setMascotState("success");
    } else {
      void handleCompleteOnboarding();
    }
  }

  function handleBackClick() {
    if (stepIndex === 0 || isBusy) return;
    setError(null);
    pendingActionRef.current = null;
    setMascotState("idle");
    setStepIndex((prev) => Math.max(0, prev - 1));
  }

  const stepTitle = (() => {
    switch (stepIndex) {
      case 0:
        return t.onboarding.nicknameTitle;
      case 1:
        return t.onboarding.languageTitle;
      case 2:
        return t.onboarding.socialTitle;
      case 3:
        return t.onboarding.durationTitle;
      default:
        return t.onboarding.discoveryTitle;
    }
  })();

  const isLastStep = stepIndex === TOTAL_STEPS - 1;

  return (
    <div
      style={{ fontFamily: "var(--font-onest), sans-serif" }}
      className="h-[100dvh] overflow-hidden sm:h-auto sm:min-h-screen sm:overflow-visible bg-pure-white flex flex-col justify-between px-4 py-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-8 sm:py-6"
    >
      {/* Header: Circular Back Button + 5 Segmented Progress Bars */}
      <header className="w-full max-w-3xl mx-auto flex items-center gap-3 sm:gap-4 shrink-0">
        <button
          type="button"
          onClick={handleBackClick}
          disabled={stepIndex === 0 || isBusy}
          aria-label={t.onboarding.backAria}
          className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-border-gray bg-pure-white hover:bg-light-gray flex items-center justify-center text-deep-charcoal transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6258D9]/35 ${
            stepIndex === 0
              ? "opacity-0 pointer-events-none"
              : "opacity-100 disabled:opacity-40"
          }`}
        >
          <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>

        <div
          className="flex-1 flex items-center gap-1.5 sm:gap-2"
          aria-label="Onboarding progress"
        >
          {Array.from({ length: TOTAL_STEPS }).map((_, idx) => {
            const isActive = idx === stepIndex;
            const isDone = idx < stepIndex;
            return (
              <div
                key={idx}
                className={`h-2 sm:h-2.5 flex-1 rounded-full transition-colors duration-300 ${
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

      {/* Main Content: Larger Mascot (Idle/Success) + Clean Title + Compact Cards */}
      <main className="w-full max-w-2xl mx-auto flex-1 min-h-0 sm:flex-none sm:my-auto py-1.5 sm:py-4 flex flex-col items-center justify-center gap-3 sm:gap-5">
        <div className="flex flex-col items-center gap-0.5 sm:gap-1 shrink-0">
          <ChallengeMascot
            key={`onboarding-mascot-${stepIndex}-${activeMascot}`}
            mascot={activeMascot}
            animationState={mascotState}
            size="xl"
            className={
              stepIndex === 4
                ? "max-sm:!w-20 max-sm:!h-20"
                : "max-sm:!w-24 max-sm:!h-24"
            }
            onSuccessComplete={handleMascotSuccessComplete}
          />
          <h1 className="text-lg sm:text-2xl font-extrabold text-deep-charcoal text-center tracking-tight leading-snug">
            {stepTitle}
          </h1>
        </div>

        {error && (
          <div className="w-full max-w-md">
            <AuthAlert variant="error" message={error} />
          </div>
        )}

        {/* STEP 1: Nickname */}
        {stepIndex === 0 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleContinueClick();
            }}
            className="w-full max-w-sm"
          >
            <input
              type="text"
              value={nickname}
              onChange={(e) => {
                setNickname(e.target.value);
                if (error) setError(null);
              }}
              placeholder={t.onboarding.nicknamePlaceholder}
              maxLength={60}
              autoFocus
              disabled={isBusy}
              aria-label={t.onboarding.nicknameTitle}
              className="w-full rounded-[16px] border-2 border-[#EAEAF0] focus:border-[#6258D9] bg-pure-white px-5 py-3.5 text-center text-base sm:text-lg font-bold text-deep-charcoal placeholder:text-subtle-ink/70 placeholder:font-medium transition-colors focus:outline-none focus:ring-4 focus:ring-[#6258D9]/10"
            />
          </form>
        )}

        {/* STEP 2: Preferred Language (Indonesia & English Cards with Circular Flags) */}
        {stepIndex === 1 && (
          <div
            role="radiogroup"
            aria-label={t.onboarding.languageTitle}
            className="w-full max-w-md grid grid-cols-2 gap-3"
          >
            {LANGUAGE_OPTIONS.map((option) => {
              const isSelected = selectedLanguage === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={isBusy}
                  onClick={() => handleSelectLanguage(option.value)}
                  className={`group rounded-[16px] border-2 px-4 py-4 sm:py-5 flex flex-col items-center justify-center gap-2.5 text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6258D9]/40 disabled:opacity-60 ${
                    isSelected
                      ? "border-[#6258D9] bg-[#6258D9]/[0.06] scale-[1.02] shadow-soft"
                      : "border-[#EAEAF0] bg-pure-white hover:border-[#6258D9]/40 hover:bg-light-gray/40"
                  }`}
                >
                  <span
                    className={`w-10 h-10 rounded-[12px] flex items-center justify-center transition-colors ${
                      isSelected ? "bg-[#6258D9]/12" : "bg-light-gray"
                    }`}
                  >
                    <LanguageFlagCircle lang={option.value} size={24} />
                  </span>
                  <span
                    className={`text-xs sm:text-sm font-semibold leading-snug ${
                      isSelected ? "text-[#6258D9]" : "text-deep-charcoal"
                    }`}
                  >
                    {option.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* STEP 3: Favorite Social Media (Instagram, TikTok, Twitter, Threads) */}
        {stepIndex === 2 && (
          <div
            role="group"
            aria-label={t.onboarding.socialTitle}
            className="w-full grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3"
          >
            {SOCIAL_MEDIA_OPTIONS.map((option) => {
              const isSelected = selectedSocials.includes(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isSelected}
                  disabled={isBusy}
                  onClick={() => toggleSocial(option.value)}
                  className={`group rounded-[14px] sm:rounded-[16px] border-2 px-3 py-3 sm:py-4 flex flex-col items-center justify-center gap-1.5 sm:gap-2 text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6258D9]/40 disabled:opacity-60 ${
                    isSelected
                      ? "border-[#6258D9] bg-[#6258D9]/[0.06] scale-[1.02] shadow-soft"
                      : "border-[#EAEAF0] bg-pure-white hover:border-[#6258D9]/40 hover:bg-light-gray/40"
                  }`}
                >
                  <span
                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-[10px] sm:rounded-[11px] flex items-center justify-center transition-colors ${
                      isSelected
                        ? "bg-[#6258D9]/12 text-[#6258D9]"
                        : "bg-light-gray text-deep-charcoal/80 group-hover:text-[#6258D9]"
                    }`}
                  >
                    <SocialPlatformIcon
                      platform={option.value}
                      className="w-4 h-4"
                    />
                  </span>
                  <span
                    className={`text-xs sm:text-[13px] font-semibold leading-snug ${
                      isSelected ? "text-[#6258D9]" : "text-deep-charcoal"
                    }`}
                  >
                    {option.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* STEP 4: Daily Social Media Duration */}
        {stepIndex === 3 && (
          <div
            role="radiogroup"
            aria-label={t.onboarding.durationTitle}
            className="w-full grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3"
          >
            {SOCIAL_DURATION_OPTIONS.map((option) => {
              const Icon = DURATION_ICONS[option.value];
              const isSelected = selectedDuration === option.value;
              const label =
                activeLang === "en" ? option.labelEn : option.labelId;

              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={isBusy}
                  onClick={() => {
                    setError(null);
                    setSelectedDuration(option.value);
                  }}
                  className={`group rounded-[14px] sm:rounded-[16px] border-2 px-3 py-3 sm:py-4 flex flex-col items-center justify-center gap-1.5 sm:gap-2 text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6258D9]/40 disabled:opacity-60 ${
                    isSelected
                      ? "border-[#6258D9] bg-[#6258D9]/[0.06] scale-[1.02] shadow-soft"
                      : "border-[#EAEAF0] bg-pure-white hover:border-[#6258D9]/40 hover:bg-light-gray/40"
                  }`}
                >
                  <span
                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-[10px] sm:rounded-[11px] flex items-center justify-center transition-colors ${
                      isSelected
                        ? "bg-[#6258D9]/12 text-[#6258D9]"
                        : "bg-light-gray text-deep-charcoal/80 group-hover:text-[#6258D9]"
                    }`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={2.1} />
                  </span>
                  <span
                    className={`text-xs sm:text-[13px] font-semibold leading-snug ${
                      isSelected ? "text-[#6258D9]" : "text-deep-charcoal"
                    }`}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* STEP 5: Where did you hear about Scrolio? */}
        {stepIndex === 4 && (
          <div
            role="radiogroup"
            aria-label={t.onboarding.discoveryTitle}
            className="w-full grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3"
          >
            {DISCOVERY_SOURCE_OPTIONS.map((option) => {
              const Icon = SOURCE_ICONS[option.value];
              const isSelected = discoverySource === option.value;
              const label =
                activeLang === "en" ? option.labelEn : option.labelId;

              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={isBusy}
                  onClick={() => {
                    setError(null);
                    setDiscoverySource(option.value);
                  }}
                  className={`group rounded-[13px] sm:rounded-[16px] border-2 px-2.5 py-2 sm:px-3 sm:py-4 flex flex-row sm:flex-col items-center justify-start sm:justify-center gap-2 text-left sm:text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6258D9]/40 disabled:opacity-60 ${
                    isSelected
                      ? "border-[#6258D9] bg-[#6258D9]/[0.06] scale-[1.01] sm:scale-[1.02] shadow-soft"
                      : "border-[#EAEAF0] bg-pure-white hover:border-[#6258D9]/40 hover:bg-light-gray/40"
                  }`}
                >
                  <span
                    className={`w-7 h-7 sm:w-9 sm:h-9 rounded-[9px] sm:rounded-[11px] flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? "bg-[#6258D9]/12 text-[#6258D9]"
                        : "bg-light-gray text-deep-charcoal/80 group-hover:text-[#6258D9]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2.1} />
                  </span>
                  <span
                    className={`text-[11px] sm:text-[13px] font-semibold leading-tight sm:leading-snug ${
                      isSelected ? "text-[#6258D9]" : "text-deep-charcoal"
                    }`}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </main>

      {/* Bottom Action: Centered Continue Pill Button (always visible without scrolling on mobile) */}
      <footer className="w-full max-w-3xl mx-auto pt-2 shrink-0 flex justify-center">
        <button
          type="button"
          disabled={!canContinue || isBusy}
          onClick={handleContinueClick}
          className="w-full sm:w-auto sm:min-w-[220px] py-3 px-8 rounded-[15px] bg-[#6258D9] hover:bg-[#4F46BA] active:translate-y-[1px] text-pure-white font-bold text-sm border-b-2 border-[#4F46BA] inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6258D9]/40 focus-visible:ring-offset-2 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-[#6258D9] disabled:active:translate-y-0"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>
                {isLastStep ? t.onboarding.finishBtn : t.onboarding.continueBtn}
              </span>
            </>
          ) : (
            <span>
              {isLastStep ? t.onboarding.finishBtn : t.onboarding.continueBtn}
            </span>
          )}
        </button>
      </footer>
    </div>
  );
}
