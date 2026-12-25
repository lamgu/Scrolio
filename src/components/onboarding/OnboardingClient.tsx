"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Flame,
  SkipForward,
} from "lucide-react";
import { ONBOARDING_SLIDES } from "@/lib/onboarding";
import { SkillLevelSelector } from "@/components/shared/SkillLevelSelector";
import { DiscoverySourceStep } from "@/components/onboarding/DiscoverySourceStep";
import { AuthAlert } from "@/components/shared/auth/AuthAlert";
import type { DiscoverySource, MainUserLevel } from "@/lib/types";

interface OnboardingClientProps {
  displayName: string;
  initialSkillLevel: MainUserLevel;
}

const SLIDE_ICONS = {
  discover: Compass,
  challenge: Flame,
  evaluation: Award,
} as const;

export function OnboardingClient({
  displayName,
  initialSkillLevel,
}: OnboardingClientProps) {
  const router = useRouter();
  const totalSteps = ONBOARDING_SLIDES.length + 2; // 3 feature slides + skill level + discovery source
  const [stepIndex, setStepIndex] = useState(0);
  const [skillLevel, setSkillLevel] = useState<MainUserLevel>(initialSkillLevel);
  const [discoverySource, setDiscoverySource] =
    useState<DiscoverySource | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const skillStepIndex = ONBOARDING_SLIDES.length;
  const discoveryStepIndex = ONBOARDING_SLIDES.length + 1;

  const isSkillStep = stepIndex === skillStepIndex;
  const isDiscoveryStep = stepIndex === discoveryStepIndex;
  const currentSlide = stepIndex < skillStepIndex ? ONBOARDING_SLIDES[stepIndex] : null;

  async function submitOnboarding(options: {
    includeSkill: boolean;
    includeDiscovery: boolean;
  }) {
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const payload: {
        completed: boolean;
        skill_level?: MainUserLevel;
        discovery_source?: DiscoverySource;
      } = {
        completed: true,
      };
      if (options.includeSkill) {
        payload.skill_level = skillLevel;
      }
      if (options.includeDiscovery && discoverySource) {
        payload.discovery_source = discoverySource;
      }

      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan status onboarding.");
        return;
      }

      router.push(data.redirectTo || "/");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  if (isDiscoveryStep) {
    return (
      <DiscoverySourceStep
        value={discoverySource}
        onChange={(src) => {
          setDiscoverySource(src);
          if (error) setError(null);
        }}
        onBack={() => {
          setError(null);
          setStepIndex(skillStepIndex);
        }}
        onContinue={() =>
          submitOnboarding({ includeSkill: true, includeDiscovery: true })
        }
        totalSteps={totalSteps}
        currentStep={stepIndex}
        submitting={submitting}
        error={error}
      />
    );
  }

  return (
    <div className="min-h-screen bg-pure-white flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl rounded-[24px] border border-border-gray bg-pure-white shadow-card p-6 sm:p-8 flex flex-col gap-6">
        {/* Top Bar: Brand & Skip */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/images/Jupi.svg"
              alt="Scrolio"
              className="w-8 h-8 object-contain"
            />
            <div>
              <span className="font-headline font-extrabold text-lg text-primary-indigo tracking-tight leading-none block">
                scrolio.
              </span>
              <span className="text-[11px] text-muted-ink">
                Halo, {displayName}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={() =>
              submitOnboarding({ includeSkill: false, includeDiscovery: false })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-headline font-bold text-muted-ink hover:text-deep-charcoal hover:bg-light-gray transition-colors disabled:opacity-50"
          >
            <span>Lewati</span>
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Step Progress Indicators */}
        <div className="flex items-center gap-2" aria-label="Progres onboarding">
          {Array.from({ length: totalSteps }).map((_, idx) => {
            const isActive = idx === stepIndex;
            const isDone = idx < stepIndex;
            return (
              <div
                key={idx}
                className={`h-2 flex-1 rounded-full transition-colors ${
                  isActive
                    ? "bg-primary-indigo"
                    : isDone
                    ? "bg-mint-accent"
                    : "bg-light-gray"
                }`}
              />
            );
          })}
        </div>

        {error && <AuthAlert variant="error" message={error} />}

        {/* Step Content */}
        {currentSlide ? (
          <div className="flex flex-col gap-5">
            <div
              className={`rounded-[20px] border border-border-gray p-6 flex flex-col sm:flex-row items-center gap-5 ${currentSlide.accentBg}`}
            >
              <div className="w-20 h-20 rounded-[18px] bg-pure-white border border-border-gray flex items-center justify-center p-3 shrink-0 shadow-soft">
                <img
                  src={currentSlide.mascotSrc}
                  alt={currentSlide.mascotAlt}
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="flex flex-col gap-1.5 text-center sm:text-left">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-headline font-bold justify-center sm:justify-start ${currentSlide.accentText}`}
                >
                  {(() => {
                    const Icon = SLIDE_ICONS[currentSlide.id];
                    return <Icon className="w-4 h-4" />;
                  })()}
                  <span>{currentSlide.stepLabel}</span>
                </span>
                <h1 className="font-headline font-extrabold text-2xl text-deep-charcoal leading-tight">
                  {currentSlide.title}
                </h1>
                <p className="text-sm text-muted-ink leading-relaxed">
                  {currentSlide.description}
                </p>
              </div>
            </div>

            <ul className="flex flex-col gap-2.5">
              {currentSlide.highlights.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 rounded-[14px] border border-border-gray bg-light-gray/40 px-3.5 py-2.5 text-xs sm:text-sm text-deep-charcoal"
                >
                  <CheckCircle2 className="w-4 h-4 text-mint-dark shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : isSkillStep ? (
          <div className="flex flex-col gap-4">
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-[11px] font-bold mb-1.5">
                Langkah 4 dari 5
              </span>
              <h1 className="font-headline font-extrabold text-2xl text-deep-charcoal">
                Pilih Tingkat Kemampuan Awal
              </h1>
              <p className="text-xs sm:text-sm text-muted-ink mt-1 leading-relaxed">
                Sesuaikan durasi dan tantangan awal dengan pengalamanmu. Kamu dapat
                mengubah pilihan ini kapan saja di halaman Settings.
              </p>
            </div>

            <SkillLevelSelector
              value={skillLevel}
              onChange={setSkillLevel}
              disabled={submitting}
              label="Pilih tingkat kemampuan awal"
            />
          </div>
        ) : null}

        {/* Bottom Navigation */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-border-gray">
          <button
            type="button"
            disabled={stepIndex === 0 || submitting}
            onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[14px] border border-border-gray bg-pure-white hover:bg-light-gray font-headline font-bold text-xs sm:text-sm text-deep-charcoal transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Sebelumnya</span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() =>
              setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1))
            }
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[14px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs sm:text-sm border-b-2 border-primary-indigo-dark transition-colors disabled:opacity-60"
          >
            <span>Berikutnya</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
