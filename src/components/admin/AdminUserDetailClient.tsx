"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Award,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Edit3,
  Globe,
  Mail,
  Power,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  X,
} from "lucide-react";
import { XpIcon } from "@/components/shared/XpIcon";
import { StreakIcon } from "@/components/shared/StreakIcon";
import type { AdminUserDetail, MainUserLevel, PublicUser } from "@/lib/types";
import { isAdminRole } from "@/lib/rbac";
import { SKILL_LEVEL_OPTIONS } from "@/lib/skill-levels";
import { getRankConfig } from "@/lib/rank-config";
import { RankBadge } from "@/components/rank/RankBadge";
import { formatDurationMMSS } from "@/lib/progression";
import {
  isOfficialMascotSvg,
  resolveMascotAvatar,
} from "@/components/shared/ScrolioMascot";

interface AdminUserDetailClientProps {
  currentAdmin: PublicUser;
  initialDetail: AdminUserDetail;
}

type DetailTab = "challenges" | "evaluations" | "activities";

function formatDateTime(iso: string | null): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatDateOnly(iso: string | null): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatGender(gender: AdminUserDetail["profile"]["gender"]): string {
  if (gender === "male") return "Laki-laki";
  if (gender === "female") return "Perempuan";
  if (gender === "other") return "Lainnya";
  return "-";
}

function formatCompetencyLabel(comp: string): string {
  if (comp === "understanding-problems") return "Understanding Problems";
  if (comp === "analyzing-perspectives") return "Analyzing Perspectives";
  if (comp === "speaking") return "Speaking";
  return comp;
}

export function AdminUserDetailClient({
  currentAdmin,
  initialDetail,
}: AdminUserDetailClientProps) {
  const router = useRouter();
  const [detail, setDetail] = useState<AdminUserDetail>(initialDetail);
  const [activeTab, setActiveTab] = useState<DetailTab>("challenges");
  const [expandedEvalId, setExpandedEvalId] = useState<string | null>(null);

  // Edit modal state
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState(initialDetail.user.display_name);
  const [editUsername, setEditUsername] = useState(initialDetail.user.username);
  const [editSkill, setEditSkill] = useState<MainUserLevel>(
    initialDetail.user.skill_level
  );
  const [editSaving, setEditSaving] = useState(false);

  // Confirmation modal state
  const [confirmAction, setConfirmAction] = useState<
    "activate" | "deactivate" | "delete" | null
  >(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const { user, profile, xpByMap, challengeHistory, evaluations, activities } =
    detail;
  const avatarSrc = resolveMascotAvatar(user.avatar_url);
  const avatarIsSvg = isOfficialMascotSvg(avatarSrc);

  const isProtectedRole = isAdminRole(user.role);
  const isSelf = user.id === currentAdmin.id;
  const canModify =
    currentAdmin.role === "super_admin" || !isProtectedRole || isSelf;

  function showToast(text: string, type: "success" | "error" = "success") {
    setToast({ text, type });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3500);
  }

  async function refreshDetail() {
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.detail) {
        setDetail(data.detail);
      }
    } catch {
      // ignore transient error
    }
  }

  function openEditModal() {
    setEditName(user.display_name);
    setEditUsername(user.username);
    setEditSkill(user.skill_level);
    setEditOpen(true);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (editSaving) return;

    if (editName.trim().length < 2) {
      showToast("Nama tampilan minimal 2 karakter.", "error");
      return;
    }
    if (!/^[a-z0-9._-]{3,24}$/.test(editUsername.trim().toLowerCase())) {
      showToast(
        "Username minimal 3 karakter (huruf kecil, angka, . _ -).",
        "error"
      );
      return;
    }

    setEditSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: editName.trim(),
          username: editUsername.trim().toLowerCase(),
          skill_level: editSkill,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal memperbarui data pengguna.", "error");
        return;
      }
      setEditOpen(false);
      showToast("Data pengguna berhasil diperbarui.");
      await refreshDetail();
    } catch {
      showToast("Gagal terhubung ke server.", "error");
    } finally {
      setEditSaving(false);
    }
  }

  async function handleConfirmAction() {
    if (!confirmAction || confirmBusy) return;
    setConfirmBusy(true);
    try {
      if (confirmAction === "delete") {
        const res = await fetch(`/api/admin/users/${user.id}`, {
          method: "DELETE",
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Gagal menghapus pengguna.", "error");
          return;
        }
        router.push("/admin?section=users");
        router.refresh();
        return;
      }

      const nextActive = confirmAction === "activate";
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: nextActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal mengubah status akun.", "error");
        return;
      }
      setConfirmAction(null);
      showToast(
        nextActive
          ? `Akun "${user.display_name}" diaktifkan.`
          : `Akun "${user.display_name}" dinonaktifkan.`
      );
      await refreshDetail();
    } catch {
      showToast("Gagal terhubung ke server.", "error");
    } finally {
      setConfirmBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-light-gray/40 pb-16">
      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-30 border-b border-border-gray bg-pure-white/95 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/admin?section=users"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[12px] border border-border-gray bg-pure-white hover:bg-warm-cream text-xs font-headline font-bold text-deep-charcoal transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4 text-primary-indigo" />
              <span>User Management</span>
            </Link>

            <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-ink truncate">
              <span>/</span>
              <span className="font-semibold text-deep-charcoal truncate">
                {user.display_name}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canModify && (
              <button
                type="button"
                onClick={openEditModal}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[12px] border border-border-gray bg-pure-white hover:bg-warm-cream text-xs font-headline font-bold text-deep-charcoal transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5 text-primary-indigo" />
                <span className="hidden sm:inline">Edit</span>
              </button>
            )}

            {canModify && !isSelf && (
              <button
                type="button"
                onClick={() =>
                  setConfirmAction(user.is_active ? "deactivate" : "activate")
                }
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[12px] border text-xs font-headline font-bold transition-colors ${
                  user.is_active
                    ? "border-border-gray bg-pure-white hover:bg-warning-soft text-deep-charcoal"
                    : "border-mint-accent bg-tertiary-soft text-mint-dark hover:brightness-95"
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {user.is_active ? "Nonaktifkan" : "Aktifkan"}
                </span>
              </button>
            )}

            {!isProtectedRole && !isSelf && (
              <button
                type="button"
                onClick={() => setConfirmAction("delete")}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[12px] border border-secondary-coral/40 bg-secondary-soft hover:bg-secondary-coral/25 text-xs font-headline font-bold text-secondary-coral-dark transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Hapus</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 flex flex-col gap-6">
        {/* Toast Notice */}
        {toast && (
          <div
            role="status"
            className={`rounded-[14px] border px-4 py-3 text-xs font-semibold flex items-center justify-between gap-2 ${
              toast.type === "error"
                ? "border-secondary-coral/50 bg-secondary-soft text-secondary-coral-dark"
                : "border-mint-accent bg-tertiary-soft text-mint-dark"
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Hero User Profile Card */}
        <section className="rounded-[22px] border border-border-gray bg-pure-white shadow-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 border-primary-soft bg-pure-white flex items-center justify-center overflow-hidden p-2 shrink-0">
              <img
                src={avatarSrc}
                alt={user.display_name}
                className={`w-full h-full ${
                  avatarIsSvg ? "object-contain" : "rounded-full object-cover"
                }`}
              />
            </div>

            <div className="min-w-0 flex flex-col gap-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-headline font-extrabold text-xl sm:text-2xl text-deep-charcoal truncate">
                  {user.display_name}
                </h1>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    user.is_active
                      ? "bg-tertiary-soft text-mint-dark"
                      : "bg-secondary-soft text-secondary-coral-dark"
                  }`}
                >
                  {user.is_active ? "Aktif" : "Nonaktif"}
                </span>
                {isProtectedRole && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-[11px] font-bold">
                    <ShieldCheck className="w-3 h-3" />
                    {user.role === "super_admin" ? "Super Admin" : "Admin"}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap text-xs text-muted-ink">
                <span className="font-mono font-semibold text-deep-charcoal/80">
                  @{user.username}
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5" />
                  {user.email}
                </span>
                {profile.email_verified && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-tertiary-soft/70 text-mint-dark text-[10.5px] font-bold">
                    <CheckCircle2 className="w-3 h-3" />
                    Terverifikasi
                  </span>
                )}
              </div>

              <div className="flex items-center gap-4 flex-wrap text-[11px] text-subtle-ink pt-1">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  Terdaftar: {formatDateOnly(user.created_at)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  Aktivitas terakhir: {formatDateTime(user.last_activity_at)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono text-muted-ink bg-light-gray/60 border border-border-gray rounded-[12px] px-3 py-2 self-start md:self-center shrink-0">
            <span>ID:</span>
            <span className="font-bold text-deep-charcoal select-all">
              {user.id}
            </span>
          </div>
        </section>

        {/* 4 KPI Summary Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex flex-col gap-1">
            <span className="text-[11px] font-headline font-bold uppercase tracking-wider text-muted-ink">
              Rank / Level
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              <RankBadge rank={user.skill_level} size="xs" className="w-7 h-7" />
              <span className="font-headline font-extrabold text-lg text-deep-charcoal">
                {getRankConfig(user.skill_level).name}
              </span>
            </div>
          </div>

          <div className="rounded-[18px] border border-primary-indigo/25 bg-primary-soft/50 p-4 flex flex-col gap-1">
            <span className="text-[11px] font-headline font-bold uppercase tracking-wider text-primary-indigo">
              Total XP
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              <XpIcon className="w-5 h-5" />
              <span className="font-mono font-extrabold text-lg text-deep-charcoal tabular-nums">
                {user.total_xp.toLocaleString("id-ID")} XP
              </span>
            </div>
          </div>

          <div className="rounded-[18px] border border-secondary-coral/35 bg-warm-cream p-4 flex flex-col gap-1">
            <span className="text-[11px] font-headline font-bold uppercase tracking-wider text-secondary-coral-dark">
              Daily Streak
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              <StreakIcon className="w-5 h-5" inactive={user.current_streak <= 0} />
              <span className="font-mono font-extrabold text-lg text-deep-charcoal tabular-nums">
                {user.current_streak} hari
              </span>
            </div>
          </div>

          <div className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex flex-col gap-1">
            <span className="text-[11px] font-headline font-bold uppercase tracking-wider text-muted-ink">
              Tantangan &amp; Evaluasi
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              <Activity className="w-5 h-5 text-mint-dark" />
              <span className="font-mono font-extrabold text-lg text-deep-charcoal tabular-nums">
                {challengeHistory.length} / {evaluations.length}
              </span>
            </div>
          </div>
        </section>

        {/* Per-Map XP + Onboarding Profile Data */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* 3 Learning Maps XP */}
          <div className="lg:col-span-5 rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col gap-3.5">
            <h2 className="font-headline font-extrabold text-sm text-deep-charcoal">
              Progres 3 Learning Maps
            </h2>

            <div className="flex flex-col gap-2.5">
              <div className="rounded-[14px] border border-soft-yellow/80 bg-warm-cream px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src="/images/Tilo.svg"
                    alt="Tilo"
                    className="h-9 w-auto object-contain shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-headline font-bold text-xs text-deep-charcoal truncate">
                      Understanding Problems
                    </p>
                    <p className="text-[11px] text-muted-ink">Tilo</p>
                  </div>
                </div>
                <span className="font-mono font-extrabold text-sm text-deep-charcoal tabular-nums shrink-0">
                  {xpByMap["understanding-problems"].toLocaleString("id-ID")} XP
                </span>
              </div>

              <div className="rounded-[14px] border border-secondary-coral/35 bg-secondary-soft/60 px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src="/images/Bibi.svg"
                    alt="Bibi"
                    className="w-9 h-auto object-contain shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-headline font-bold text-xs text-deep-charcoal truncate">
                      Analyzing Perspectives
                    </p>
                    <p className="text-[11px] text-muted-ink">Bibi</p>
                  </div>
                </div>
                <span className="font-mono font-extrabold text-sm text-secondary-coral-dark tabular-nums shrink-0">
                  {xpByMap["analyzing-perspectives"].toLocaleString("id-ID")} XP
                </span>
              </div>

              <div className="rounded-[14px] border border-primary-indigo/25 bg-primary-soft/60 px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src="/images/Jupi.svg"
                    alt="Jupi"
                    className="h-8 w-auto object-contain shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-headline font-bold text-xs text-deep-charcoal truncate">
                      Speaking
                    </p>
                    <p className="text-[11px] text-muted-ink">Jupi</p>
                  </div>
                </div>
                <span className="font-mono font-extrabold text-sm text-primary-indigo tabular-nums shrink-0">
                  {xpByMap.speaking.toLocaleString("id-ID")} XP
                </span>
              </div>
            </div>
          </div>

          {/* Profile & Onboarding Insights */}
          <div className="lg:col-span-7 rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline font-extrabold text-sm text-deep-charcoal flex items-center gap-2">
                <UserIcon className="w-4 h-4 text-primary-indigo" />
                <span>Profil &amp; Data Onboarding</span>
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  profile.onboarding_completed
                    ? "bg-tertiary-soft text-mint-dark"
                    : "bg-warning-soft text-deep-charcoal"
                }`}
              >
                {profile.onboarding_completed
                  ? "Onboarding Selesai"
                  : "Belum Onboarding"}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-[12px] bg-light-gray/60 p-3">
                <p className="text-[11px] text-muted-ink">Jenis Kelamin</p>
                <p className="font-bold text-deep-charcoal mt-0.5">
                  {formatGender(profile.gender)}
                </p>
              </div>

              <div className="rounded-[12px] bg-light-gray/60 p-3">
                <p className="text-[11px] text-muted-ink">Tahun Kelahiran</p>
                <p className="font-mono font-bold text-deep-charcoal mt-0.5">
                  {profile.birth_year ?? "-"}
                </p>
              </div>

              <div className="rounded-[12px] bg-light-gray/60 p-3">
                <p className="text-[11px] text-muted-ink inline-flex items-center gap-1">
                  <Globe className="w-3 h-3" />
                  Bahasa
                </p>
                <p className="font-bold text-deep-charcoal mt-0.5">
                  {profile.preferred_language === "en"
                    ? "English"
                    : "Bahasa Indonesia"}
                </p>
              </div>

              <div className="rounded-[12px] bg-light-gray/60 p-3">
                <p className="text-[11px] text-muted-ink">Durasi Medsos / Hari</p>
                <p className="font-bold text-deep-charcoal mt-0.5">
                  {profile.daily_social_media_duration || "-"}
                </p>
              </div>

              <div className="rounded-[12px] bg-light-gray/60 p-3">
                <p className="text-[11px] text-muted-ink">Sumber Kenal Scrolio</p>
                <p className="font-bold text-deep-charcoal mt-0.5">
                  {profile.discovery_source || "-"}
                </p>
              </div>

              <div className="rounded-[12px] bg-light-gray/60 p-3">
                <p className="text-[11px] text-muted-ink">Media Sosial Favorit</p>
                <p className="font-bold text-deep-charcoal mt-0.5">
                  {profile.favorite_social_media.length > 0
                    ? profile.favorite_social_media.join(", ")
                    : "-"}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Detailed Tabbed History Section */}
        <section className="rounded-[22px] border border-border-gray bg-pure-white overflow-hidden">
          <div className="px-5 pt-4 border-b border-border-gray flex items-center gap-2 overflow-x-auto">
            {(
              [
                {
                  id: "challenges" as const,
                  label: `Riwayat Tantangan (${challengeHistory.length})`,
                  icon: Compass,
                },
                {
                  id: "evaluations" as const,
                  label: `Hasil Evaluasi AI (${evaluations.length})`,
                  icon: Award,
                },
                {
                  id: "activities" as const,
                  label: `Aktivitas Terbaru (${activities.length})`,
                  icon: Activity,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-headline font-bold border-b-2 transition-colors whitespace-nowrap ${
                    active
                      ? "border-primary-indigo text-primary-indigo"
                      : "border-transparent text-muted-ink hover:text-deep-charcoal"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-5">
            {/* TAB 1: Challenge History */}
            {activeTab === "challenges" &&
              (challengeHistory.length === 0 ? (
                <p className="text-xs text-muted-ink text-center py-8">
                  Pengguna ini belum menyelesaikan tantangan.
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {challengeHistory.map((ch) => {
                    const totalXp =
                      ch.xp_understanding + ch.xp_analyzing + ch.xp_speaking;
                    const totalDur =
                      ch.stage1_duration_sec +
                      ch.stage2_duration_sec +
                      ch.stage3_duration_sec;

                    return (
                      <div
                        key={ch.id}
                        className="rounded-[16px] border border-border-gray bg-light-gray/30 p-4 flex flex-col gap-3"
                      >
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-[10.5px] font-bold">
                                {ch.category_name || "General"}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-pure-white border border-border-gray text-[10.5px] font-bold text-deep-charcoal">
                                {ch.selected_level}
                              </span>
                              <span className="font-mono text-[11px] text-muted-ink">
                                {formatDateTime(ch.completed_at)}
                              </span>
                            </div>
                            <h3 className="font-headline font-extrabold text-sm text-deep-charcoal mt-1.5">
                              {ch.challenge_title || ch.challenge_id}
                            </h3>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-xs text-muted-ink inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              {formatDurationMMSS(totalDur)}
                            </span>
                            <span className="px-2.5 py-1 rounded-full bg-warning-soft font-mono text-xs font-extrabold text-deep-charcoal tabular-nums">
                              +{totalXp} XP
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
                          <div className="rounded-[10px] bg-warm-cream border border-soft-yellow/70 px-3 py-1.5 flex items-center justify-between">
                            <span className="font-headline font-bold text-deep-charcoal">
                              Tilo
                            </span>
                            <span className="font-bold text-deep-charcoal tabular-nums">
                              {ch.score_understanding}/100 · +{ch.xp_understanding} XP
                            </span>
                          </div>
                          <div className="rounded-[10px] bg-secondary-soft/60 border border-secondary-coral/35 px-3 py-1.5 flex items-center justify-between">
                            <span className="font-headline font-bold text-secondary-coral-dark">
                              Bibi
                            </span>
                            <span className="font-bold text-deep-charcoal tabular-nums">
                              {ch.score_analyzing}/100 · +{ch.xp_analyzing} XP
                            </span>
                          </div>
                          <div className="rounded-[10px] bg-primary-soft/60 border border-primary-indigo/25 px-3 py-1.5 flex items-center justify-between">
                            <span className="font-headline font-bold text-primary-indigo">
                              Jupi
                            </span>
                            <span className="font-bold text-deep-charcoal tabular-nums">
                              {ch.score_speaking}/100 · +{ch.xp_speaking} XP
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}

            {/* TAB 2: AI Evaluations */}
            {activeTab === "evaluations" &&
              (evaluations.length === 0 ? (
                <p className="text-xs text-muted-ink text-center py-8">
                  Belum ada hasil evaluasi AI untuk pengguna ini.
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {evaluations.map((ev) => {
                    const expanded = expandedEvalId === ev.id;
                    return (
                      <div
                        key={ev.id}
                        className="rounded-[16px] border border-border-gray bg-pure-white overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedEvalId(expanded ? null : ev.id)
                          }
                          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-light-gray/40 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-[10.5px] font-bold">
                                {formatCompetencyLabel(ev.competency)}
                              </span>
                              <span className="font-mono text-[11px] text-muted-ink">
                                {formatDateTime(ev.created_at)}
                              </span>
                            </div>
                            <p className="font-headline font-bold text-sm text-deep-charcoal truncate mt-1">
                              {ev.content_title}
                            </p>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <span className="px-2.5 py-1 rounded-full bg-light-gray font-mono text-xs font-extrabold text-deep-charcoal tabular-nums">
                              {ev.final_score}/100
                            </span>
                            {expanded ? (
                              <ChevronUp className="w-4 h-4 text-muted-ink" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-muted-ink" />
                            )}
                          </div>
                        </button>

                        {expanded && (
                          <div className="px-4 pb-4 pt-2 border-t border-border-gray bg-light-gray/30 flex flex-col gap-3">
                            {ev.feedback && (
                              <p className="text-xs text-deep-charcoal leading-relaxed bg-pure-white border border-border-gray rounded-[12px] p-3">
                                {ev.feedback}
                              </p>
                            )}

                            {ev.component_scores.length > 0 && (
                              <div className="flex flex-col gap-2">
                                {ev.component_scores.map((cs, idx) => (
                                  <div
                                    key={`${ev.id}_${idx}`}
                                    className="rounded-[12px] border border-border-gray bg-pure-white p-3 text-xs flex flex-col gap-1"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-headline font-bold text-deep-charcoal">
                                        {cs.name} ({cs.weight}%)
                                      </span>
                                      <span className="font-mono font-bold text-primary-indigo">
                                        {cs.score}/100
                                      </span>
                                    </div>
                                    {cs.reason && (
                                      <p className="text-muted-ink leading-relaxed">
                                        {cs.reason}
                                      </p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}

            {/* TAB 3: Activities */}
            {activeTab === "activities" &&
              (activities.length === 0 ? (
                <p className="text-xs text-muted-ink text-center py-8">
                  Belum ada log aktivitas untuk pengguna ini.
                </p>
              ) : (
                <div className="divide-y divide-border-gray border border-border-gray rounded-[14px] overflow-hidden">
                  {activities.map((act) => (
                    <div
                      key={act.id}
                      className="px-4 py-3 flex items-start justify-between gap-3 bg-pure-white"
                    >
                      <div className="min-w-0">
                        <p className="font-headline font-bold text-xs text-deep-charcoal">
                          {act.title}
                        </p>
                        <p className="text-[11px] text-muted-ink mt-0.5">
                          {act.detail}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] text-subtle-ink shrink-0">
                        {formatDateTime(act.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
          </div>
        </section>
      </main>

      {/* Edit User Modal */}
      {editOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-deep-charcoal/50"
          onClick={() => setEditOpen(false)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[20px] bg-pure-white border border-border-gray p-6 flex flex-col gap-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline font-extrabold text-base text-deep-charcoal">
                Edit Pengguna
              </h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label="Tutup form edit"
                className="text-muted-ink hover:text-deep-charcoal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-deep-charcoal">
                Nama Tampilan
              </label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
                className="px-3 py-2 rounded-[10px] border border-border-gray text-xs"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-deep-charcoal">
                Username
              </label>
              <input
                type="text"
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value)}
                required
                className="px-3 py-2 rounded-[10px] border border-border-gray text-xs"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-deep-charcoal">
                Tingkat Kemampuan
              </label>
              <select
                value={editSkill}
                onChange={(e) => setEditSkill(e.target.value as MainUserLevel)}
                className="px-3 py-2 rounded-[10px] border border-border-gray bg-pure-white text-xs"
              >
                {SKILL_LEVEL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="px-3.5 py-2 rounded-[10px] border border-border-gray text-xs font-semibold text-muted-ink"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="px-4 py-2 rounded-[10px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs disabled:opacity-60"
              >
                {editSaving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Activate / Deactivate / Delete Modal */}
      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-deep-charcoal/50"
          onClick={() => setConfirmAction(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[20px] bg-pure-white border border-border-gray p-5 flex flex-col gap-4 shadow-xl"
          >
            <div>
              <h3 className="font-headline font-extrabold text-base text-deep-charcoal">
                {confirmAction === "delete"
                  ? "Hapus Akun Pengguna?"
                  : confirmAction === "deactivate"
                  ? "Nonaktifkan Akun?"
                  : "Aktifkan Kembali Akun?"}
              </h3>
              <p className="text-xs text-muted-ink mt-1 leading-relaxed">
                {confirmAction === "delete"
                  ? `Akun "${user.display_name}" (${user.email}) akan dihapus permanen.`
                  : confirmAction === "deactivate"
                  ? `Akun "${user.display_name}" tidak akan bisa masuk sampai diaktifkan kembali.`
                  : `Akun "${user.display_name}" akan dapat masuk kembali ke Scrolio.`}
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-3.5 py-2 rounded-[10px] border border-border-gray text-xs font-semibold text-muted-ink"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={handleConfirmAction}
                className={`px-4 py-2 rounded-[10px] font-headline font-bold text-xs transition-colors disabled:opacity-60 ${
                  confirmAction === "delete"
                    ? "bg-secondary-coral hover:bg-secondary-coral-dark text-deep-charcoal"
                    : "bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white"
                }`}
              >
                {confirmBusy ? "Memproses..." : "Ya, Lanjutkan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
