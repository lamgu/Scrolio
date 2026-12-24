"use client";

import { CheckCircle2, Clock } from "lucide-react";
import { SKILL_LEVEL_OPTIONS } from "@/lib/skill-levels";
import type { MainUserLevel } from "@/lib/types";

interface SkillLevelSelectorProps {
  value: MainUserLevel;
  onChange: (level: MainUserLevel) => void;
  disabled?: boolean;
  label?: string;
}

export function SkillLevelSelector({
  value,
  onChange,
  disabled = false,
  label = "Pilih Tingkat Kemampuan",
}: SkillLevelSelectorProps) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex flex-col gap-2.5"
    >
      {SKILL_LEVEL_OPTIONS.map((option) => {
        const isSelected = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={`w-full text-left rounded-[16px] border p-3.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/35 disabled:opacity-60 disabled:cursor-not-allowed ${
              isSelected
                ? "border-primary-indigo bg-primary-soft/60 shadow-soft"
                : "border-border-gray bg-pure-white hover:bg-warm-cream/60 hover:border-primary-indigo/35"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-headline font-extrabold text-sm text-deep-charcoal">
                    {option.title}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      isSelected
                        ? "bg-primary-indigo text-pure-white"
                        : "bg-light-gray text-muted-ink"
                    }`}
                  >
                    {option.badge}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-muted-ink">
                    <Clock className="w-3 h-3" />
                    {option.durationLabel}
                  </span>
                </div>
                <p className="text-xs text-muted-ink leading-relaxed">
                  {option.description}
                </p>
              </div>

              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                  isSelected
                    ? "text-primary-indigo"
                    : "border-2 border-border-gray"
                }`}
              >
                {isSelected && <CheckCircle2 className="w-5 h-5 fill-primary-soft" />}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
