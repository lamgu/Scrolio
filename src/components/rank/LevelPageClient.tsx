"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowUpCircle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crown,
  Loader2,
  Lock,
  Route,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import type { RankOverviewPayload, RankUpgradeResult } from "@/lib/db";
import {
  RANK_TIERS,
  getRankConfig,
  type RankId,
} from "@/lib/rank-config";
import type { LearningMapId } from "@/lib/progression";
import { RankBadge } from "./RankBadge";
import {
  isOfficialMascotSvg,
  resolveMascotAvatar,
} from "@/components/shared/ScrolioMascot";
import { soundManager } from "@/lib/sound";
import { useLanguage } from "@/components/shared/LanguageProvider";
import { getLocaleCode } from "@/lib/i18n";

interface LevelPageClientProps {
  initialOverview: RankOverviewPayload;
}

type FlipStage = "idle" | "flip-out" | "flip-in-prep" | "flip-in";

const MAP_STAT_CONFIG: {
  id: LearningMapId;
  label: string;
  mascotSrc: string;
  mascotBg: string;
  barClass: string;
}[] = [
  {
    id: "understanding-problems",
    label: "Understanding Problems",
    mascotSrc: "/images/Tilo.svg",
    mascotBg: "bg-warm-cream border-soft-yellow/70",
    barClass: "bg-soft-yellow",
  },
  {
    id: "analyzing-perspectives",
    label: "Analyzing Perspectives",
    mascotSrc: "/images/Bibi.svg",
    mascotBg: "bg-secondary-soft/50 border-secondary-coral/40",
    barClass: "bg-secondary-coral",
  },
  {
    id: "speaking",
    label: "Speaking",
    mascotSrc: "/images/Jupi.svg",
    mascotBg: "bg-primary-soft/60 border-primary-indigo/30",
    barClass: "bg-primary-indigo",
  },
];

function formatCompactXp(xp: number): string {
  if (xp >= 1000) {
    const val = xp / 1000;
    return Number.isInteger(val) ? `${val}K` : `${val.toFixed(1)}K`;
  }
  return String(xp);
}

export function LevelPageClient({ initialOverview }: LevelPageClientProps) {
  const router = useRouter();
  const { lang, tr } = useLanguage();
  const locale = getLocaleCode(lang);
  const [overview, setOverview] = useState<RankOverviewPayload>(initialOverview);
  const [displayedRank, setDisplayedRank] = useState<RankId>(
    initialOverview.readiness.currentRank.id
  );
  const [flipStage, setFlipStage] = useState<FlipStage>("idle");
  const [upgrading, setUpgrading] = useState(false);
  const [upgradeError, setUpgradeError] = useState<string | null>(null);
  const [justUpgradedTo, setJustUpgradedTo] = useState<RankId | null>(null);
  const [rankPathOpen, setRankPathOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(true);

  const upgradeLockRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const readiness = overview.readiness;
  const activeRankConfig = getRankConfig(displayedRank);
  const isMaxRank = !readiness.nextRank;
  const completedMapsCount = MAP_STAT_CONFIG.filter(
    (m) => readiness.mapReady[m.id]
  ).length;

  async function handleUpgradeRank() {
    if (upgradeLockRef.current || !readiness.canUpgradeRank) return;
    upgradeLockRef.current = true;
    setUpgrading(true);
    setUpgradeError(null);
    soundManager.unlockFromGesture();

    try {
      const res = await fetch("/api/rank/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const data = (await res.json()) as RankUpgradeResult;

      if (!res.ok || !data.ok) {
        setUpgradeError(
          !data.ok && data.error
            ? data.error
            : "Gagal memproses kenaikan Rank. Coba lagi."
        );
        if (!data.ok && data.overview) {
          setOverview(data.overview);
          setDisplayedRank(data.overview.readiness.currentRank.id);
        }
        setUpgrading(false);
        upgradeLockRef.current = false;
        return;
      }

      // Server confirmed & persisted the +1 Rank upgrade — run smooth 3D Y-axis flip!
      setFlipStage("flip-out");

      const tMid = window.setTimeout(() => {
        setDisplayedRank(data.toRank);
        setOverview(data.overview);
        setJustUpgradedTo(data.toRank);
        setFlipStage("flip-in-prep");
        soundManager.play("levelUp");

        const tIn = window.setTimeout(() => {
          setFlipStage("flip-in");

          const tDone = window.setTimeout(() => {
            setFlipStage("idle");
            setUpgrading(false);
            upgradeLockRef.current = false;
            router.refresh();
          }, 520);
          timersRef.current.push(tDone);
        }, 28);
        timersRef.current.push(tIn);
      }, 340);

      timersRef.current.push(tMid);
    } catch {
      setUpgradeError("Koneksi terputus saat menaikkan Rank. Coba lagi.");
      setUpgrading(false);
      upgradeLockRef.current = false;
    }
  }

  function getBadgeFlipStyle(): React.CSSProperties {
    if (flipStage === "flip-out") {
      return {
        transform: "rotateY(90deg) scale(1.06)",
        transition: "transform 330ms cubic-bezier(0.55, 0.05, 0.68, 0.53)",
      };
    }
    if (flipStage === "flip-in-prep") {
      return {
        transform: "rotateY(-90deg) scale(1.08)",
        transition: "none",
      };
    }
    if (flipStage === "flip-in") {
      return {
        transform: "rotateY(0deg) scale(1)",
        transition: "transform 480ms cubic-bezier(0.22, 1, 0.36, 1)",
      };
    }
    return {
      transform: "rotateY(0deg) scale(1)",
      transition: "transform 300ms ease-out",
    };
  }

  return (
    <div className="w-full max-w-[1220px] mx-auto pb-24 lg:pb-12 flex flex-col gap-4">
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-headline font-extrabold text-2xl sm:text-[28px] text-deep-charcoal tracking-tight">
          Your Rank
        </h1>

        {overview.currentUserPosition !== null && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-warm-cream border border-border-gray font-mono text-xs font-bold text-deep-charcoal tabular-nums">
            <Crown className="w-3.5 h-3.5 text-primary-indigo" />#
            {overview.currentUserPosition}
          </span>
        )}
      </header>

      {/* Centered Hero Rank canvas + Right Rail (Rank Path stacked directly above Leaderboard) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] min-[1360px]:grid-cols-[260px_minmax(0,1fr)_260px] min-[1440px]:grid-cols-[280px_minmax(0,1fr)_280px] gap-6 xl:gap-8 items-start">
        {/* Symmetrical invisible left spacer on wide screens so the Hero Rank icon sits mathematically dead-center */}
        <div aria-hidden="true" className="hidden min-[1360px]:block" />

        {/* CENTER COLUMN — Dead-center & lowered slightly for visual balance */}
        <div className="w-full flex flex-col items-center gap-8 pt-4 sm:pt-8 lg:pt-14 xl:pt-16">
          {/* MAIN RANK DISPLAY — Pure open canvas, no border or box behind badge */}
          <section className="relative w-full pt-2 pb-2 flex flex-col items-center text-center">
            {/* Soft ambient glow directly behind badge */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 w-56 h-56 rounded-full opacity-20 blur-3xl transition-colors duration-500"
              style={{ backgroundColor: activeRankConfig.theme.glowHex }}
            />

            {/* Hero Badge with 3D Y-Axis Flip Rotation */}
            <div
              className="relative z-10 flex items-center justify-center my-1"
              style={{ perspective: "1000px" }}
            >
              <div
                style={getBadgeFlipStyle()}
                className="relative flex items-center justify-center will-change-transform"
              >
                <RankBadge
                  rank={displayedRank}
                  size="hero"
                  className="drop-shadow-sm"
                />
              </div>

              {justUpgradedTo && flipStage !== "flip-out" && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-2 -right-2 w-8 h-8 rounded-full bg-soft-yellow border-2 border-deep-charcoal text-deep-charcoal flex items-center justify-center animate-celebrate-bounce"
                >
                  <Sparkles className="w-4 h-4" />
                </span>
              )}
            </div>

            {/* Rank Name & Level */}
            <div className="relative z-10 mt-5 flex flex-col items-center gap-1.5">
              <h2 className="font-headline font-extrabold text-2xl sm:text-3xl uppercase tracking-[0.12em] text-deep-charcoal leading-none">
                {activeRankConfig.name}
              </h2>
              <span
                className={`px-3 py-0.5 rounded-full font-mono text-xs font-bold uppercase tracking-widest ${activeRankConfig.theme.pillBg} ${activeRankConfig.theme.pillText}`}
              >
                Level {activeRankConfig.level}
              </span>
            </div>

            {/* Overall EXP Progress Bar */}
            <div className="relative z-10 w-full max-w-sm mt-6 flex flex-col items-center gap-2">
              <div className="w-full h-3.5 rounded-full bg-light-gray border border-border-gray/80 overflow-hidden p-0.5">
                <div
                  className={`h-full rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${activeRankConfig.theme.barFill}`}
                  style={{ width: `${Math.max(readiness.progressPercent, 4)}%` }}
                />
              </div>

              <p className="font-mono text-sm font-bold text-deep-charcoal tabular-nums">
                {isMaxRank
                  ? `${readiness.totalExp.toLocaleString(locale)} EXP · MAX RANK`
                  : `${readiness.rankProgressXp.toLocaleString(locale)} / ${readiness.targetExp.toLocaleString(locale)} EXP`}
              </p>
            </div>

            {/* Inline Upgrade Error (if any) */}
            {upgradeError && (
              <div
                role="alert"
                className="relative z-10 mt-5 w-full max-w-sm rounded-[14px] border border-secondary-coral/40 bg-secondary-soft px-3.5 py-2.5 flex items-center justify-center gap-2 text-xs font-medium text-deep-charcoal"
              >
                <AlertCircle className="w-4 h-4 text-secondary-coral-dark shrink-0" />
                <span>{upgradeError}</span>
              </div>
            )}

            {/* Manual Rank Upgrade CTA — ONLY shown when ALL 3 Learning Maps meet next Rank requirement */}
            {readiness.canUpgradeRank && readiness.nextRank && (
              <div className="relative z-10 mt-6 w-full max-w-xs">
                <button
                  type="button"
                  disabled={upgrading}
                  onClick={() => void handleUpgradeRank()}
                  className="w-full py-4 px-6 rounded-[18px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-base border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft inline-flex items-center justify-center gap-2.5 transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {upgrading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>{tr("Menaikkan Rank...", "Ranking Up...")}</span>
                    </>
                  ) : (
                    <>
                      <ArrowUpCircle className="w-5 h-5 text-soft-yellow" />
                      <span>{tr("Naik Rank", "Rank Up")}</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </section>

          {/* NEXT RANK REQUIREMENTS STATISTICS — Directly below Rank display */}
          <section className="w-full max-w-md flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-headline font-extrabold text-sm text-deep-charcoal">
                {readiness.nextRank
                  ? tr(
                      `Syarat ke ${readiness.nextRank.name}`,
                      `Requirements for ${readiness.nextRank.name}`
                    )
                  : tr("Statistik Kompetensi", "Competency Stats")}
              </h3>
              <span
                className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold tabular-nums ${
                  readiness.canUpgradeRank || isMaxRank
                    ? "bg-tertiary-soft text-mint-dark"
                    : "bg-light-gray text-muted-ink"
                }`}
              >
                {isMaxRank
                  ? "Max Rank"
                  : tr(
                      `${completedMapsCount}/3 Terpenuhi`,
                      `${completedMapsCount}/3 Completed`
                    )}
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              {MAP_STAT_CONFIG.map((item) => {
                const mapXp = readiness.xpByMap[item.id];
                const targetXp = readiness.nextRank
                  ? readiness.nextRank.minXpPerMap
                  : readiness.currentRank.minXpPerMap;
                const remaining = Math.max(0, targetXp - mapXp);
                const ready = readiness.mapReady[item.id];
                const pct =
                  targetXp > 0
                    ? Math.min(100, Math.round((mapXp / targetXp) * 100))
                    : 100;

                return (
                  <div
                    key={item.id}
                    className={`rounded-[16px] border px-3.5 py-3 flex flex-col gap-2 transition-colors ${
                      ready
                        ? "border-mint-accent/80 bg-tertiary-soft/25"
                        : "border-border-gray bg-pure-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-[10px] border p-1 flex items-center justify-center shrink-0 ${item.mascotBg}`}
                        >
                          <img
                            src={item.mascotSrc}
                            alt={item.label}
                            className="w-full h-full object-contain"
                          />
                        </span>
                        <span className="font-headline font-bold text-xs text-deep-charcoal truncate">
                          {item.label}
                        </span>
                      </div>

                      {ready ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-tertiary-soft text-mint-dark font-headline font-bold text-[11px] shrink-0">
                          <Check className="w-3 h-3" strokeWidth={3} />
                          Siap
                        </span>
                      ) : (
                        <span className="font-mono text-[11px] font-bold text-secondary-coral-dark tabular-nums shrink-0">
                          -{remaining.toLocaleString("id-ID")} XP
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 h-2 rounded-full bg-light-gray overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-[width] duration-500 ${
                            ready ? "bg-mint-dark" : item.barClass
                          }`}
                          style={{ width: `${Math.max(pct, mapXp > 0 ? 4 : 0)}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-muted-ink tabular-nums shrink-0">
                        {mapXp.toLocaleString("id-ID")} /{" "}
                        {targetXp.toLocaleString("id-ID")}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN — Rank Path stacked directly above Leaderboard */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
          {/* RANK PATH (on top of Leaderboard) */}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => setRankPathOpen((open) => !open)}
              aria-expanded={rankPathOpen}
              className={`w-full rounded-[16px] border px-4 py-3 flex items-center justify-between gap-2.5 font-headline font-bold text-sm transition-all ${
                rankPathOpen
                  ? "border-primary-indigo bg-primary-soft/60 text-primary-indigo shadow-xs"
                  : "border-border-gray bg-pure-white hover:bg-warm-cream text-deep-charcoal"
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Route className="w-4 h-4 text-primary-indigo shrink-0" />
                <span>Rank Path</span>
              </span>
              {rankPathOpen ? (
                <ChevronUp className="w-4 h-4 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" />
              )}
            </button>

            {/* Collapsible 5-Tier Rank Path */}
            <div
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                rankPathOpen
                  ? "grid-rows-[1fr] opacity-100"
                  : "grid-rows-[0fr] opacity-0 pointer-events-none"
              }`}
            >
              <div className="overflow-hidden">
                <div className="pt-0.5 flex flex-col gap-2">
                  {RANK_TIERS.map((tier) => {
                    const status: "completed" | "current" | "locked" =
                      tier.level < activeRankConfig.level
                        ? "completed"
                        : tier.level === activeRankConfig.level
                        ? "current"
                        : "locked";

                    return (
                      <div
                        key={tier.id}
                        aria-current={status === "current" ? "step" : undefined}
                        className={`rounded-[16px] border px-3 py-2.5 flex items-center justify-between gap-2.5 transition-all ${
                          status === "current"
                            ? "border-primary-indigo bg-primary-soft/55 shadow-xs"
                            : status === "completed"
                            ? "border-mint-accent/80 bg-pure-white"
                            : "border-border-gray/80 bg-light-gray/45"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <RankBadge
                            rank={tier.id}
                            size="xs"
                            locked={status === "locked"}
                            className="w-9 h-9 shrink-0"
                          />
                          <div className="min-w-0">
                            <p
                              className={`font-headline font-bold text-xs leading-tight truncate ${
                                status === "locked"
                                  ? "text-subtle-ink"
                                  : status === "current"
                                  ? "text-primary-indigo"
                                  : "text-deep-charcoal"
                              }`}
                            >
                              {tier.name}
                            </p>
                            <p className="font-mono text-[10px] font-semibold text-muted-ink tabular-nums mt-0.5">
                              {tier.minXpPerMap === 0
                                ? "Level 1"
                                : `${formatCompactXp(tier.minXpPerMap)} XP / map`}
                            </p>
                          </div>
                        </div>

                        {status === "completed" && (
                          <span
                            aria-label="Selesai"
                            className="w-5 h-5 rounded-full bg-mint-accent text-mint-dark flex items-center justify-center shrink-0"
                          >
                            <Check className="w-3 h-3" strokeWidth={3} />
                          </span>
                        )}
                        {status === "current" && (
                          <span className="px-2 py-0.5 rounded-full bg-primary-indigo text-pure-white font-mono text-[10px] font-bold shrink-0">
                            Lv.{tier.level}
                          </span>
                        )}
                        {status === "locked" && (
                          <span
                            aria-label="Terkunci"
                            className="w-5 h-5 rounded-full bg-pure-white border border-border-gray text-subtle-ink flex items-center justify-center shrink-0"
                          >
                            <Lock className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* LEADERBOARD (directly below Rank Path) */}
          <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            {/* Toggle Button positioned on the LEFT of Leaderboard */}
            <button
              type="button"
              onClick={() => setLeaderboardOpen((open) => !open)}
              aria-expanded={leaderboardOpen}
              aria-label={
                leaderboardOpen ? "Tutup Leaderboard" : "Buka Leaderboard"
              }
              title={leaderboardOpen ? "Tutup Leaderboard" : "Buka Leaderboard"}
              className={`w-10 h-11 rounded-[14px] border flex items-center justify-center shrink-0 transition-all ${
                leaderboardOpen
                  ? "border-primary-indigo/40 bg-primary-soft/60 text-primary-indigo hover:bg-primary-soft"
                  : "border-border-gray bg-pure-white text-muted-ink hover:bg-warm-cream hover:text-deep-charcoal"
              }`}
            >
              {leaderboardOpen ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setLeaderboardOpen((open) => !open)}
              aria-expanded={leaderboardOpen}
              className={`flex-1 rounded-[16px] border px-3.5 py-2.5 flex items-center justify-between gap-2 font-headline font-bold text-sm transition-all ${
                leaderboardOpen
                  ? "border-primary-indigo bg-primary-soft/60 text-primary-indigo shadow-xs"
                  : "border-border-gray bg-pure-white hover:bg-warm-cream text-deep-charcoal"
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Trophy className="w-4 h-4 text-primary-indigo shrink-0" />
                <span className="truncate">Leaderboard</span>
              </span>
              <span className="font-mono text-[11px] font-semibold text-muted-ink tabular-nums shrink-0">
                {overview.leaderboard.length}
              </span>
            </button>
          </div>

          <div
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              leaderboardOpen
                ? "grid-rows-[1fr] opacity-100"
                : "grid-rows-[0fr] opacity-0 pointer-events-none"
            }`}
          >
            <div className="overflow-hidden">
              {overview.leaderboard.length === 0 ? (
                <div className="rounded-[20px] border border-border-gray bg-warm-cream/60 py-10 px-5 flex flex-col items-center text-center gap-2 text-muted-ink">
                  <Users className="w-7 h-7 text-subtle-ink" />
                  <p className="font-headline font-bold text-sm text-deep-charcoal">
                    Belum ada data leaderboard
                  </p>
                </div>
              ) : (
                <div className="rounded-[22px] border border-border-gray bg-pure-white shadow-card divide-y divide-border-gray/80 overflow-hidden">
                  {overview.leaderboard.map((entry) => {
                    const avatarSrc = resolveMascotAvatar(entry.avatarUrl);
                    const avatarIsSvg = isOfficialMascotSvg(avatarSrc);
                    const rankCfg = getRankConfig(entry.rankId);

                    const medalStyle =
                      entry.position === 1
                        ? "bg-soft-yellow text-deep-charcoal border-deep-charcoal/20"
                        : entry.position === 2
                        ? "bg-light-gray text-deep-charcoal border-border-gray"
                        : entry.position === 3
                        ? "bg-secondary-soft text-secondary-coral-dark border-secondary-coral/40"
                        : "bg-pure-white text-muted-ink border-transparent";

                    return (
                      <div
                        key={entry.userId}
                        className={`px-3.5 py-3 flex items-center justify-between gap-2 transition-colors ${
                          entry.isCurrentUser
                            ? "bg-primary-soft/55"
                            : "hover:bg-warm-cream/45"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full border font-mono text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums ${medalStyle}`}
                          >
                            {entry.position}
                          </span>

                          <div className="w-8 h-8 rounded-full border border-border-gray bg-pure-white p-1 flex items-center justify-center overflow-hidden shrink-0">
                            <img
                              src={avatarSrc}
                              alt={entry.displayName}
                              width={28}
                              height={28}
                              className={`w-full h-full ${
                                avatarIsSvg
                                  ? "object-contain"
                                  : "rounded-full object-cover"
                              }`}
                            />
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <p className="font-headline font-bold text-xs text-deep-charcoal truncate">
                                {entry.displayName}
                              </p>
                              {entry.isCurrentUser && (
                                <span className="px-1.5 py-0.5 rounded-md bg-primary-indigo text-pure-white font-headline font-bold text-[9px] leading-none shrink-0">
                                  You
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1 mt-0.5">
                              <RankBadge
                                rank={entry.rankId}
                                size="xs"
                                className="w-3.5 h-3.5"
                              />
                              <span className="text-[11px] font-semibold text-muted-ink truncate">
                                {rankCfg.name}
                              </span>
                            </div>
                          </div>
                        </div>

                        <span className="shrink-0 font-mono text-xs font-bold text-deep-charcoal tabular-nums">
                          {entry.totalExp.toLocaleString("id-ID")}{" "}
                          <span className="text-muted-ink font-semibold text-[10px]">
                            EXP
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
