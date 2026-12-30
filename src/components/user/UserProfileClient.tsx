"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  Compass,
  Edit3,
  Settings,
  X,
} from "lucide-react";
import type { ChallengeHistoryRecord, PublicUser } from "@/lib/types";
import type { LearningMapId } from "@/lib/progression";
import { getRankConfig } from "@/lib/rank-config";
import { RankBadge } from "@/components/rank/RankBadge";
import { XpIcon } from "@/components/shared/XpIcon";
import { StreakIcon } from "@/components/shared/StreakIcon";
import {
  isOfficialMascotSvg,
  resolveMascotAvatar,
} from "@/components/shared/ScrolioMascot";
import { ProfileSettingsForm } from "@/components/user/ProfileSettingsForm";
import { useLanguage } from "@/components/shared/LanguageProvider";
import { getLocaleCode } from "@/lib/i18n";

interface UserProfileClientProps {
  user: PublicUser;
  xpByMap: Record<LearningMapId, number>;
  currentStreak: number;
  challengeHistory: ChallengeHistoryRecord[];
}

function formatShortDate(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function UserProfileClient({
  user,
  xpByMap,
  currentStreak,
  challengeHistory,
}: UserProfileClientProps) {
  const { lang, tr } = useLanguage();
  const locale = getLocaleCode(lang);
  const [editOpen, setEditOpen] = useState(false);

  const avatarSrc = resolveMascotAvatar(user.avatar_url);
  const isMascotAvatar = isOfficialMascotSvg(avatarSrc);
  const rankCfg = getRankConfig(user.skill_level);

  const mapCards: {
    id: LearningMapId;
    title: string;
    mascotSrc: string;
    mascotClass: string;
    cardClass: string;
    xpClass: string;
  }[] = [
    {
      id: "understanding-problems",
      title: "Understanding Problems",
      mascotSrc: "/images/tilo.svg",
      mascotClass: "h-9 w-auto",
      cardClass:
        "border-soft-yellow/80 bg-warm-cream hover:border-soft-yellow",
      xpClass: "text-deep-charcoal",
    },
    {
      id: "analyzing-perspectives",
      title: "Analyzing Perspectives",
      mascotSrc: "/images/bibi.svg",
      mascotClass: "w-9 h-auto",
      cardClass:
        "border-secondary-coral/35 bg-secondary-soft/60 hover:border-secondary-coral/60",
      xpClass: "text-secondary-coral-dark",
    },
    {
      id: "speaking",
      title: "Speaking",
      mascotSrc: "/images/jupi.svg",
      mascotClass: "h-8 w-auto",
      cardClass:
        "border-primary-indigo/25 bg-primary-soft/60 hover:border-primary-indigo/50",
      xpClass: "text-primary-indigo",
    },
  ];

  return (
    <div className="w-full max-w-[960px] mx-auto flex flex-col gap-5 pb-24 lg:pb-12">
      {/* Top Bar — Title Only + Clean Actions */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-headline font-extrabold text-2xl text-deep-charcoal tracking-tight">
          {tr("Profil", "Profile")}
        </h1>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] border border-border-gray bg-pure-white hover:bg-primary-soft hover:border-primary-indigo/40 font-headline font-bold text-xs text-deep-charcoal hover:text-primary-indigo transition-colors"
          >
            <Edit3 className="w-3.5 h-3.5 text-primary-indigo" />
            <span>{tr("Edit", "Edit")}</span>
          </button>

          <Link
            href="/settings"
            aria-label={tr("Pengaturan", "Settings")}
            className="w-9 h-9 rounded-[12px] border border-border-gray bg-pure-white hover:bg-warm-cream flex items-center justify-center text-muted-ink hover:text-deep-charcoal transition-colors"
          >
            <Settings className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Hero Identity Card — Matching Admin User Detail (Minimal) */}
      <section
        data-tour="profile-card"
        className="rounded-[20px] sm:rounded-[24px] border border-border-gray bg-pure-white p-4 sm:p-6 shadow-xs flex items-center gap-3.5 sm:gap-5"
      >
        <img
          src={avatarSrc}
          alt={user.display_name}
          className={`w-14 h-14 sm:w-20 sm:h-20 rounded-full border-2 border-primary-soft shrink-0 ${
            isMascotAvatar
              ? "object-contain p-2 sm:p-2.5 bg-pure-white"
              : "object-cover bg-warm-cream"
          }`}
        />
        <div className="min-w-0 flex flex-col gap-0.5">
          <h2 className="font-headline font-extrabold text-lg sm:text-2xl text-deep-charcoal truncate leading-tight">
            {user.display_name}
          </h2>
          <p className="text-xs sm:text-sm font-medium text-muted-ink truncate">
            @{user.username}
          </p>
        </div>
      </section>

      {/* 4 KPI Summary Cards — Exact Admin Detail Style */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        <Link
          href="/level"
          className="rounded-[18px] border border-border-gray bg-pure-white hover:border-primary-indigo/40 p-4 flex flex-col gap-1.5 transition-colors"
        >
          <span className="text-[11px] font-headline font-bold uppercase tracking-wider text-muted-ink">
            Rank
          </span>
          <div className="flex items-center gap-2">
            <RankBadge rank={user.skill_level} size="xs" className="w-7 h-7" />
            <span className="font-headline font-extrabold text-lg text-deep-charcoal truncate">
              {rankCfg.name}
            </span>
          </div>
        </Link>

        <div className="rounded-[18px] border border-primary-indigo/25 bg-primary-soft/50 p-4 flex flex-col gap-1.5">
          <span className="text-[11px] font-headline font-bold uppercase tracking-wider text-primary-indigo">
            Total XP
          </span>
          <div className="flex items-center gap-2">
            <XpIcon className="w-5 h-5" />
            <span className="font-mono font-extrabold text-lg text-deep-charcoal tabular-nums">
              {user.total_xp.toLocaleString(locale)} XP
            </span>
          </div>
        </div>

        <div className="rounded-[18px] border border-secondary-coral/35 bg-warm-cream p-4 flex flex-col gap-1.5">
          <span className="text-[11px] font-headline font-bold uppercase tracking-wider text-secondary-coral-dark">
            Daily Streak
          </span>
          <div className="flex items-center gap-2">
            <StreakIcon className="w-5 h-5" inactive={currentStreak <= 0} />
            <span className="font-mono font-extrabold text-lg text-deep-charcoal tabular-nums">
              {currentStreak} {tr("hari", "days")}
            </span>
          </div>
        </div>

        <Link
          href="/activity"
          className="rounded-[18px] border border-border-gray bg-pure-white hover:border-primary-indigo/40 p-4 flex flex-col gap-1.5 transition-colors"
        >
          <span className="text-[11px] font-headline font-bold uppercase tracking-wider text-muted-ink">
            {tr("Tantangan", "Challenges")}
          </span>
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-mint-dark shrink-0" />
            <span className="font-mono font-extrabold text-lg text-deep-charcoal tabular-nums">
              {challengeHistory.length}
            </span>
          </div>
        </Link>
      </section>

      {/* Progres 3 Learning Maps (Onboarding card intentionally removed) */}
      <section className="rounded-[22px] border border-border-gray bg-pure-white p-5 flex flex-col gap-3.5">
        <h2 className="font-headline font-extrabold text-sm text-deep-charcoal">
          Learning Maps
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {mapCards.map((m) => (
            <Link
              key={m.id}
              href={`/learning-maps/${m.id}`}
              className={`rounded-[16px] border px-4 py-3.5 flex items-center justify-between gap-3 transition-colors ${m.cardClass}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={m.mascotSrc}
                  alt={m.title}
                  className={`${m.mascotClass} object-contain shrink-0`}
                />
                <span className="font-headline font-bold text-xs text-deep-charcoal leading-snug">
                  {m.title}
                </span>
              </div>
              <span
                className={`font-mono font-extrabold text-sm tabular-nums shrink-0 ${m.xpClass}`}
              >
                {xpByMap[m.id].toLocaleString(locale)} XP
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Riwayat Tantangan */}
      <section className="rounded-[22px] border border-border-gray bg-pure-white overflow-hidden">
        <div className="px-5 py-4 border-b border-border-gray flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-primary-indigo shrink-0" />
            <h2 className="font-headline font-extrabold text-sm text-deep-charcoal">
              {tr(
                `Riwayat Tantangan (${challengeHistory.length})`,
                `Challenge History (${challengeHistory.length})`
              )}
            </h2>
          </div>

          {challengeHistory.length > 0 && (
            <Link
              href="/activity"
              className="text-xs font-headline font-bold text-primary-indigo hover:underline"
            >
              {tr("Lihat semua", "View all")}
            </Link>
          )}
        </div>

        <div className="p-5">
          {challengeHistory.length === 0 ? (
            <p className="text-xs text-muted-ink text-center py-6">
              {tr("Belum ada tantangan selesai.", "No completed challenges yet.")}
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {challengeHistory.slice(0, 6).map((ch) => {
                const totalXp =
                  ch.xp_understanding + ch.xp_analyzing + ch.xp_speaking;
                return (
                  <div
                    key={ch.id}
                    className="rounded-[16px] border border-border-gray bg-light-gray/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-headline font-bold text-xs sm:text-sm text-deep-charcoal truncate">
                        {ch.challenge_title}
                      </p>
                      <span className="text-[11px] text-muted-ink">
                        {formatShortDate(ch.completed_at, locale)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-warning-soft font-mono text-xs font-bold text-deep-charcoal tabular-nums">
                        <XpIcon className="w-3.5 h-3.5" />+{totalXp} XP
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Clean Edit Profile Modal */}
      {editOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={tr("Edit Profil", "Edit Profile")}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-deep-charcoal/50 backdrop-blur-[2px]"
          onClick={() => setEditOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[24px] border border-border-gray bg-pure-white p-5 sm:p-6 shadow-2xl flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline font-extrabold text-base text-deep-charcoal">
                {tr("Edit Profil", "Edit Profile")}
              </h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label="Tutup"
                className="w-8 h-8 rounded-[10px] border border-border-gray bg-pure-white hover:bg-light-gray flex items-center justify-center text-muted-ink hover:text-deep-charcoal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ProfileSettingsForm initialUser={user} />
          </div>
        </div>
      )}
    </div>
  );
}
