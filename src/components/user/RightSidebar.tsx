"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  PanelRightClose,
  PanelRightOpen,
  Sparkles,
  Trophy,
} from "lucide-react";
import type { DailyQuestItem, PublicUser } from "@/lib/types";
import type { UserEnergyState } from "@/lib/energy";
import { EnergyIndicator } from "@/components/shared/EnergyIndicator";

interface RightSidebarProps {
  user: PublicUser;
  quests: DailyQuestItem[];
  energy: UserEnergyState;
  collapsed?: boolean;
  onRequestExpand?: () => void;
}

const WEEK_DAYS = [
  { label: "S", active: true, today: false },
  { label: "S", active: true, today: false },
  { label: "R", active: true, today: false },
  { label: "K", active: true, today: false },
  { label: "J", active: true, today: true },
  { label: "S", active: false, today: false },
  { label: "M", active: false, today: false },
];

export function RightSidebar({
  user,
  quests,
  energy,
  collapsed = false,
  onRequestExpand,
}: RightSidebarProps) {
  const [manualCompact, setManualCompact] = useState(false);
  const [streakOpen, setStreakOpen] = useState(true);
  const [questsOpen, setQuestsOpen] = useState(true);

  const isCompact = collapsed || manualCompact;
  const completedQuests = quests.filter((q) => q.completed).length;

  function expandSidebar(openSection?: "streak" | "quests") {
    setManualCompact(false);
    onRequestExpand?.();
    if (openSection === "streak") setStreakOpen(true);
    if (openSection === "quests") setQuestsOpen(true);
  }

  return (
    <aside
      aria-label="Daily Progress"
      className={`hidden lg:block relative shrink-0 border-l border-border-gray bg-pure-white sticky top-0 h-screen overflow-hidden transition-[width] duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[width] ${
        isCompact ? "w-[78px]" : "w-[272px] xl:w-[288px]"
      }`}
    >
      {/* LAYER 1: Full Expanded Sidebar (locked width prevents jitter/reflow) */}
      <div
        aria-hidden={isCompact}
        className={`w-[272px] xl:w-[288px] h-full p-5 flex flex-col justify-between overflow-y-auto no-scrollbar transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isCompact
            ? "opacity-0 translate-x-3 pointer-events-none"
            : "opacity-100 translate-x-0 delay-100"
        }`}
      >
        <div className="flex flex-col gap-5 w-full">
          <div className="flex items-center justify-between">
            <h2 className="font-headline font-extrabold text-sm text-deep-charcoal whitespace-nowrap">
              Daily Progress
            </h2>
            <button
              type="button"
              onClick={() => setManualCompact(true)}
              aria-label="Perkecil sidebar"
              className="w-8 h-8 rounded-[10px] border border-border-gray bg-pure-white hover:bg-light-gray text-muted-ink hover:text-deep-charcoal flex items-center justify-center transition-colors shrink-0"
            >
              <PanelRightClose className="w-4 h-4" />
            </button>
          </div>

          {/* Server-Synced Energy Indicator */}
          <EnergyIndicator initialEnergy={energy} variant="card" />

          {/* Daily Streak (Independently Collapsible) */}
          <section className="rounded-[18px] border border-border-gray bg-warm-cream overflow-hidden">
            <button
              type="button"
              onClick={() => setStreakOpen((prev) => !prev)}
              aria-expanded={streakOpen}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-pure-white/40 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-[12px] bg-secondary-soft border border-secondary-coral/25 flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5 text-secondary-coral fill-secondary-coral/30" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-headline font-bold text-sm text-deep-charcoal leading-tight truncate">
                    Daily Streak
                  </h3>
                  <span className="font-mono text-xs font-semibold text-secondary-coral-dark tabular-nums">
                    {user.current_streak} hari
                  </span>
                </div>
              </div>
              <span className="w-7 h-7 rounded-full bg-pure-white border border-border-gray flex items-center justify-center text-muted-ink shrink-0">
                {streakOpen ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
            </button>

            {streakOpen && (
              <div className="px-4 pb-4 pt-1">
                <div className="grid grid-cols-7 gap-1.5 text-center">
                  {WEEK_DAYS.map((day, idx) => (
                    <div
                      key={idx}
                      className={`py-1.5 rounded-[10px] font-headline text-xs font-bold ${
                        day.today
                          ? "bg-secondary-coral text-deep-charcoal"
                          : day.active
                          ? "bg-primary-indigo text-pure-white"
                          : "bg-pure-white border border-border-gray text-subtle-ink"
                      }`}
                    >
                      {day.label}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Daily Quests (Independently Collapsible) */}
          <section className="rounded-[18px] border border-border-gray bg-pure-white overflow-hidden">
            <button
              type="button"
              onClick={() => setQuestsOpen((prev) => !prev)}
              aria-expanded={questsOpen}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-light-gray/70 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-[12px] bg-primary-soft border border-primary-indigo/15 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4 text-primary-indigo" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-headline font-bold text-sm text-deep-charcoal leading-tight truncate">
                    Daily Quests
                  </h3>
                  <span className="font-mono text-xs font-semibold text-primary-indigo tabular-nums">
                    {completedQuests}/{quests.length}
                  </span>
                </div>
              </div>
              <span className="w-7 h-7 rounded-full bg-light-gray border border-border-gray flex items-center justify-center text-muted-ink shrink-0">
                {questsOpen ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
            </button>

            {questsOpen && (
              <div className="px-4 pb-4 pt-1 flex flex-col gap-2.5">
                {quests.map((quest) => {
                  const pct = Math.min(
                    100,
                    Math.round((quest.progress / quest.target) * 100)
                  );
                  const barClass =
                    quest.completed || quest.accent === "mint"
                      ? "bg-mint-accent"
                      : quest.accent === "yellow"
                      ? "bg-soft-yellow"
                      : quest.accent === "coral"
                      ? "bg-secondary-coral"
                      : "bg-primary-indigo";

                  return (
                    <div
                      key={quest.id}
                      className="rounded-[14px] border border-border-gray bg-light-gray/45 p-3 flex flex-col gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-headline font-bold text-[13px] text-deep-charcoal leading-snug">
                          {quest.title}
                        </span>
                        {quest.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-mint-dark shrink-0" />
                        ) : (
                          <span className="font-mono text-xs font-semibold text-primary-indigo tabular-nums shrink-0">
                            {quest.progress}/{quest.target}
                          </span>
                        )}
                      </div>

                      <div className="w-full h-2 rounded-full bg-pure-white border border-border-gray/70 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${barClass}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <span className="font-mono text-[11px] font-semibold text-muted-ink tabular-nums">
                        +{quest.xp_reward} XP
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Bottom Daily Goal */}
        <div className="mt-5 w-full rounded-[16px] border border-border-gray bg-warm-cream p-3.5 flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-headline font-bold text-deep-charcoal">
              Daily Goal
            </span>
            <span className="font-mono font-semibold text-primary-indigo tabular-nums">
              140 / 200 XP
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-pure-white border border-border-gray overflow-hidden">
            <div className="h-full w-[70%] rounded-full bg-primary-indigo" />
          </div>
        </div>
      </div>

      {/* LAYER 2: Smooth Compact Rail (cross-fades cleanly without DOM pop) */}
      <div
        aria-hidden={!isCompact}
        className={`absolute inset-0 w-[78px] py-5 px-3 flex flex-col items-center justify-between transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isCompact
            ? "opacity-100 scale-100 delay-150 pointer-events-auto"
            : "opacity-0 scale-95 pointer-events-none"
        }`}
      >
        <div className="flex flex-col items-center gap-3.5 w-full">
          <button
            type="button"
            onClick={() => expandSidebar()}
            title="Buka Daily Progress"
            aria-label="Buka sidebar Daily Progress"
            className="w-10 h-10 rounded-[12px] border border-border-gray bg-pure-white text-muted-ink hover:text-primary-indigo hover:bg-primary-soft flex items-center justify-center transition-colors"
          >
            <PanelRightOpen className="w-4 h-4" />
          </button>

          <EnergyIndicator
            initialEnergy={energy}
            variant="rail"
            onClick={() => expandSidebar()}
          />

          <button
            type="button"
            onClick={() => expandSidebar("streak")}
            title={`Daily Streak: ${user.current_streak} hari`}
            className="w-12 py-2.5 rounded-[14px] bg-warm-cream border border-border-gray flex flex-col items-center gap-1 hover:border-secondary-coral transition-colors"
          >
            <Flame className="w-5 h-5 text-secondary-coral fill-secondary-coral/25" />
            <span className="font-mono text-xs font-semibold text-deep-charcoal tabular-nums">
              {user.current_streak}d
            </span>
          </button>

          <button
            type="button"
            onClick={() => expandSidebar("quests")}
            title={`Daily Quests: ${completedQuests}/${quests.length}`}
            className="w-12 py-2.5 rounded-[14px] bg-primary-soft border border-border-gray flex flex-col items-center gap-1 hover:border-primary-indigo transition-colors"
          >
            <Trophy className="w-5 h-5 text-primary-indigo" />
            <span className="font-mono text-xs font-semibold text-primary-indigo tabular-nums">
              {completedQuests}/{quests.length}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => expandSidebar()}
          title="Daily Goal: 140 / 200 XP"
          className="w-12 py-2.5 rounded-[14px] bg-warm-cream border border-border-gray flex flex-col items-center gap-1 hover:border-primary-indigo transition-colors"
        >
          <Sparkles className="w-4 h-4 text-primary-indigo" />
          <span className="font-mono text-[10px] font-semibold text-primary-indigo tabular-nums">
            70%
          </span>
        </button>
      </div>
    </aside>
  );
}
