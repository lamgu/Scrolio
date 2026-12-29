"use client";

import Link from "next/link";
import {
  Activity,
  Award,
  CheckCircle2,
  Flame,
  Layers,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import type { AdminOverviewData } from "@/lib/types";
import type { AdminSection } from "./AdminSidebar";
import { resolveMascotAvatar } from "@/components/shared/ScrolioMascot";
import { getRankConfig } from "@/lib/rank-config";
import { RankBadge } from "@/components/rank/RankBadge";

interface AdminOverviewSectionProps {
  overview: AdminOverviewData;
  onNavigate: (section: AdminSection) => void;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function AdminOverviewSection({
  overview,
  onNavigate,
}: AdminOverviewSectionProps) {
  const { stats, recentUsers, recentActivities, evaluationOverview, activitySummary } =
    overview;

  const summaryCards = [
    {
      label: "Total Pengguna",
      value: stats.totalUsers,
      icon: Users,
      tone: "bg-primary-soft text-primary-indigo",
    },
    {
      label: "Pengguna Aktif",
      value: stats.activeUsers,
      icon: UserCheck,
      tone: "bg-tertiary-soft text-mint-dark",
    },
    {
      label: "Pengguna Nonaktif",
      value: stats.inactiveUsers,
      icon: UserX,
      tone: "bg-secondary-soft text-secondary-coral-dark",
    },
    {
      label: "Total Konten",
      value: stats.totalContent,
      icon: Layers,
      tone: "bg-warning-soft text-deep-charcoal",
    },
    {
      label: "Total Tantangan",
      value: stats.totalChallenges,
      icon: Flame,
      tone: "bg-warm-cream text-secondary-coral-dark",
    },
    {
      label: "Total Evaluasi",
      value: stats.totalEvaluations,
      icon: Award,
      tone: "bg-primary-soft text-primary-indigo",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Summary Cards */}
      <section
        aria-label="Ringkasan Platform"
        className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5"
      >
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex items-center justify-between gap-3 shadow-card"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-muted-ink truncate">
                  {card.label}
                </p>
                <p className="font-mono font-semibold text-2xl text-deep-charcoal mt-1 tabular-nums">
                  {card.value.toLocaleString("id-ID")}
                </p>
              </div>
              <span
                className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 ${card.tone}`}
              >
                <Icon className="w-5 h-5" />
              </span>
            </div>
          );
        })}
      </section>

      {/* User Activity Overview & Evaluation Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* User Activity Overview */}
        <section className="rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary-indigo" />
              <h2 className="font-headline font-extrabold text-base text-deep-charcoal">
                User Activity Overview
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("activities")}
              className="text-xs font-bold text-primary-indigo hover:underline"
            >
              Detail Aktivitas
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[14px] border border-border-gray bg-light-gray/50 p-3.5">
              <p className="text-[11px] text-muted-ink">Aktif 24 Jam Terakhir</p>
              <p className="font-mono font-semibold text-xl text-deep-charcoal mt-1 tabular-nums">
                {activitySummary.activeLast24h}
              </p>
            </div>
            <div className="rounded-[14px] border border-border-gray bg-light-gray/50 p-3.5">
              <p className="text-[11px] text-muted-ink">Aktif 7 Hari Terakhir</p>
              <p className="font-mono font-semibold text-xl text-deep-charcoal mt-1 tabular-nums">
                {activitySummary.activeLast7d}
              </p>
            </div>
            <div className="rounded-[14px] border border-border-gray bg-light-gray/50 p-3.5">
              <p className="text-[11px] text-muted-ink">Tantangan (7 Hari)</p>
              <p className="font-mono font-semibold text-xl text-mint-dark mt-1 tabular-nums">
                {activitySummary.challengesCompleted7d}
              </p>
            </div>
            <div className="rounded-[14px] border border-border-gray bg-light-gray/50 p-3.5">
              <p className="text-[11px] text-muted-ink">Evaluasi (7 Hari)</p>
              <p className="font-mono font-semibold text-xl text-primary-indigo mt-1 tabular-nums">
                {activitySummary.evaluations7d}
              </p>
            </div>
          </div>
        </section>

        {/* Evaluation Overview */}
        <section className="rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-primary-indigo" />
              <h2 className="font-headline font-extrabold text-base text-deep-charcoal">
                Evaluation Overview
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("evaluations")}
              className="text-xs font-bold text-primary-indigo hover:underline"
            >
              Lihat Semua
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-[14px] border border-border-gray bg-warm-cream p-3 text-center">
              <p className="text-[11px] text-muted-ink">Understanding</p>
              <p className="font-mono font-semibold text-xl text-deep-charcoal mt-1 tabular-nums">
                {evaluationOverview.averageUnderstanding}
              </p>
            </div>
            <div className="rounded-[14px] border border-border-gray bg-secondary-soft/60 p-3 text-center">
              <p className="text-[11px] text-muted-ink">Analyzing</p>
              <p className="font-mono font-semibold text-xl text-secondary-coral-dark mt-1 tabular-nums">
                {evaluationOverview.averageAnalyzing}
              </p>
            </div>
            <div className="rounded-[14px] border border-border-gray bg-primary-soft/70 p-3 text-center">
              <p className="text-[11px] text-muted-ink">Speaking</p>
              <p className="font-mono font-semibold text-xl text-primary-indigo mt-1 tabular-nums">
                {evaluationOverview.averageSpeaking}
              </p>
            </div>
          </div>

          <p className="text-xs text-muted-ink">
            Rata-rata skor dari{" "}
            <strong className="text-deep-charcoal">
              {evaluationOverview.totalEvaluations}
            </strong>{" "}
            hasil evaluasi AI yang tercatat di database.
          </p>
        </section>
      </div>

      {/* Recent Users & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent Users */}
        <section className="rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline font-extrabold text-base text-deep-charcoal">
              Recent Users
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("users")}
              className="text-xs font-bold text-primary-indigo hover:underline"
            >
              Kelola Pengguna
            </button>
          </div>

          {recentUsers.length === 0 ? (
            <p className="text-xs text-muted-ink py-6 text-center">
              Belum ada pengguna terdaftar.
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-border-gray/70">
              {recentUsers.map((u) => (
                <Link
                  key={u.id}
                  href={`/admin/users/${u.id}`}
                  className="group py-2.5 px-2 -mx-2 rounded-[12px] flex items-center justify-between gap-3 hover:bg-warm-cream/60 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={resolveMascotAvatar(u.avatar_url)}
                      alt={u.display_name}
                      className="w-8 h-8 rounded-full object-contain border border-border-gray bg-light-gray p-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-headline font-bold text-deep-charcoal group-hover:text-primary-indigo transition-colors truncate">
                        {u.display_name}
                      </p>
                      <p className="text-[11px] text-muted-ink truncate">
                        {u.email}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-gray text-[10px] font-bold text-deep-charcoal">
                      <RankBadge
                        rank={u.skill_level}
                        size="xs"
                        className="w-3.5 h-3.5"
                      />
                      {getRankConfig(u.skill_level).name}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        u.is_active
                          ? "bg-tertiary-soft text-mint-dark"
                          : "bg-secondary-soft text-secondary-coral-dark"
                      }`}
                    >
                      {u.is_active ? "Aktif" : "Nonaktif"}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Recent Activity */}
        <section className="rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline font-extrabold text-base text-deep-charcoal">
              Recent Activity
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("activities")}
              className="text-xs font-bold text-primary-indigo hover:underline"
            >
              Lihat Semua
            </button>
          </div>

          {recentActivities.length === 0 ? (
            <p className="text-xs text-muted-ink py-6 text-center">
              Belum ada aktivitas tercatat.
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-border-gray/70">
              {recentActivities.map((act) => (
                <div
                  key={act.id}
                  className="py-2.5 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-primary-indigo shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-deep-charcoal truncate">
                        {act.user_name} — {act.title}
                      </p>
                      <p className="text-[11px] text-muted-ink truncate">
                        {act.detail}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-subtle-ink shrink-0">
                    {formatDateTime(act.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
