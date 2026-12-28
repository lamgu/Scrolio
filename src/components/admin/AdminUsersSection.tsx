"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Power,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type {
  AdminUserDetail,
  AdminUserListItem,
  MainUserLevel,
  PublicUser,
} from "@/lib/types";
import { isAdminRole } from "@/lib/rbac";
import { SKILL_LEVEL_OPTIONS } from "@/lib/skill-levels";
import { resolveMascotAvatar } from "@/components/shared/ScrolioMascot";

interface AdminUsersSectionProps {
  currentAdmin: PublicUser;
  onNotify: (text: string, type?: "success" | "error") => void;
  onDataChanged: () => void;
}

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function AdminUsersSection({
  currentAdmin,
  onNotify,
  onDataChanged,
}: AdminUsersSectionProps) {
  const [items, setItems] = useState<AdminUserListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [skillFilter, setSkillFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [activityFilter, setActivityFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(true);

  const [detailTarget, setDetailTarget] = useState<AdminUserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [editTarget, setEditTarget] = useState<AdminUserListItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editUsername, setEditUsername] = useState("");
  const [editSkill, setEditSkill] = useState<MainUserLevel>("Beginner");
  const [editSaving, setEditSaving] = useState(false);

  const [confirmAction, setConfirmAction] = useState<{
    type: "activate" | "deactivate" | "delete";
    user: AdminUserListItem;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const limit = 10;

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (search.trim()) params.set("q", search.trim());
      if (skillFilter !== "all") params.set("skill_level", skillFilter);
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (activityFilter !== "all") params.set("activity", activityFilter);
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);

      const res = await fetch(`/api/admin/users?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || "Gagal memuat daftar pengguna.", "error");
        return;
      }
      setItems(data.items || []);
      setTotal(Number(data.total || 0));
    } catch {
      onNotify("Tidak dapat terhubung ke server.", "error");
    } finally {
      setLoading(false);
    }
  }, [
    activityFilter,
    dateFrom,
    dateTo,
    onNotify,
    page,
    search,
    skillFilter,
    statusFilter,
  ]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function openDetail(userId: string) {
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || "Gagal memuat detail pengguna.", "error");
        return;
      }
      setDetailTarget(data.detail);
    } catch {
      onNotify("Gagal terhubung ke server.", "error");
    } finally {
      setDetailLoading(false);
    }
  }

  function openEdit(user: AdminUserListItem) {
    setEditTarget(user);
    setEditName(user.display_name);
    setEditUsername(user.username);
    setEditSkill(user.skill_level);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget || editSaving) return;

    if (editName.trim().length < 2) {
      onNotify("Nama tampilan minimal 2 karakter.", "error");
      return;
    }
    if (!/^[a-z0-9._-]{3,24}$/.test(editUsername.trim().toLowerCase())) {
      onNotify("Username minimal 3 karakter (huruf kecil, angka, . _ -).", "error");
      return;
    }

    setEditSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${editTarget.id}`, {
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
        onNotify(data.error || "Gagal memperbarui data pengguna.", "error");
        return;
      }
      setEditTarget(null);
      onNotify("Data pengguna berhasil diperbarui.");
      await loadUsers();
      onDataChanged();
    } catch {
      onNotify("Gagal terhubung ke server.", "error");
    } finally {
      setEditSaving(false);
    }
  }

  async function handleConfirmAction() {
    if (!confirmAction || confirmBusy) return;
    setConfirmBusy(true);
    try {
      const { type, user } = confirmAction;
      if (type === "delete") {
        const res = await fetch(`/api/admin/users/${user.id}`, {
          method: "DELETE",
        });
        const data = await res.json();
        if (!res.ok) {
          onNotify(data.error || "Gagal menghapus pengguna.", "error");
          return;
        }
        onNotify(`Akun "${user.display_name}" berhasil dihapus.`);
      } else {
        const nextActive = type === "activate";
        const res = await fetch(`/api/admin/users/${user.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ is_active: nextActive }),
        });
        const data = await res.json();
        if (!res.ok) {
          onNotify(data.error || "Gagal mengubah status akun.", "error");
          return;
        }
        onNotify(
          nextActive
            ? `Akun "${user.display_name}" diaktifkan.`
            : `Akun "${user.display_name}" dinonaktifkan.`
        );
      }
      setConfirmAction(null);
      await loadUsers();
      onDataChanged();
    } catch {
      onNotify("Gagal terhubung ke server.", "error");
    } finally {
      setConfirmBusy(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <>
      <section className="rounded-[20px] border border-border-gray bg-pure-white overflow-hidden">
        <div className="p-5 border-b border-border-gray flex flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-[12px] bg-primary-soft text-primary-indigo flex items-center justify-center">
              <Users className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-headline font-extrabold text-base text-deep-charcoal">
                User Management
              </h2>
              <p className="text-xs text-muted-ink">
                Kelola akun pengguna, detail progres, status aktivasi, dan tingkat kemampuan.
              </p>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-subtle-ink absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari nama atau email..."
                className="w-full pl-9 pr-3 py-2 rounded-[10px] border border-border-gray bg-light-gray/60 text-xs focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-primary-indigo/25"
              />
            </div>

            <select
              value={skillFilter}
              onChange={(e) => {
                setSkillFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter tingkat kemampuan"
              className="px-3 py-2 rounded-[10px] border border-border-gray bg-pure-white text-xs font-semibold text-deep-charcoal"
            >
              <option value="all">Semua Level</option>
              {SKILL_LEVEL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.title}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter status akun"
              className="px-3 py-2 rounded-[10px] border border-border-gray bg-pure-white text-xs font-semibold text-deep-charcoal"
            >
              <option value="all">Semua Status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>

            <select
              value={activityFilter}
              onChange={(e) => {
                setActivityFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter aktivitas"
              className="px-3 py-2 rounded-[10px] border border-border-gray bg-pure-white text-xs font-semibold text-deep-charcoal"
            >
              <option value="all">Semua Aktivitas</option>
              <option value="active_7d">Aktif 7 Hari Terakhir</option>
              <option value="inactive_7d">Tidak Aktif 7 Hari</option>
              <option value="has_challenges">Pernah Tantangan</option>
            </select>

            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              aria-label="Registrasi dari tanggal"
              className="px-2.5 py-2 rounded-[10px] border border-border-gray bg-pure-white text-xs text-deep-charcoal"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              aria-label="Registrasi sampai tanggal"
              className="px-2.5 py-2 rounded-[10px] border border-border-gray bg-pure-white text-xs text-deep-charcoal"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs text-muted-ink">
            Memuat daftar pengguna...
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-xs text-muted-ink">
            Tidak ada pengguna yang cocok dengan filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-gray bg-light-gray/60 text-[11px] font-headline font-bold uppercase tracking-wider text-muted-ink">
                  <th className="py-3 px-4">Pengguna</th>
                  <th className="py-3 px-4">Level &amp; XP</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Registrasi</th>
                  <th className="py-3 px-4">Aktivitas Terakhir</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-gray text-xs">
                {items.map((u) => {
                  const isProtectedRole = isAdminRole(u.role);
                  const isSelf = u.id === currentAdmin.id;
                  const canModify =
                    currentAdmin.role === "super_admin" || !isProtectedRole || isSelf;

                  return (
                    <tr key={u.id} className="hover:bg-warm-cream/40">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={resolveMascotAvatar(u.avatar_url)}
                            alt={u.display_name}
                            className="w-9 h-9 rounded-full object-contain border border-border-gray bg-light-gray p-0.5 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-headline font-bold text-deep-charcoal truncate">
                                {u.display_name}
                              </span>
                              {isProtectedRole && (
                                <span className="px-1.5 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-[10px] font-bold">
                                  {u.role === "super_admin" ? "Super Admin" : "Admin"}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-muted-ink truncate">
                              {u.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-deep-charcoal">
                          {u.skill_level}
                        </p>
                        <p className="font-mono text-[11px] text-primary-indigo">
                          {u.total_xp.toLocaleString("id-ID")} XP
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            u.is_active
                              ? "bg-tertiary-soft text-mint-dark"
                              : "bg-secondary-soft text-secondary-coral-dark"
                          }`}
                        >
                          {u.is_active ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-muted-ink">
                        {formatDate(u.created_at)}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-muted-ink">
                        {formatDate(u.last_activity_at)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDetail(u.id)}
                            title="Detail Pengguna"
                            className="p-1.5 rounded-[8px] border border-border-gray hover:bg-primary-soft hover:text-primary-indigo text-muted-ink transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canModify && (
                            <button
                              type="button"
                              onClick={() => openEdit(u)}
                              title="Edit Pengguna"
                              className="p-1.5 rounded-[8px] border border-border-gray hover:bg-warm-cream text-muted-ink hover:text-deep-charcoal transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canModify && !isSelf && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({
                                  type: u.is_active ? "deactivate" : "activate",
                                  user: u,
                                })
                              }
                              title={u.is_active ? "Nonaktifkan Akun" : "Aktifkan Akun"}
                              className={`p-1.5 rounded-[8px] border border-border-gray transition-colors ${
                                u.is_active
                                  ? "hover:bg-warning-soft text-muted-ink hover:text-deep-charcoal"
                                  : "hover:bg-tertiary-soft text-mint-dark"
                              }`}
                            >
                              <Power className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {!isProtectedRole && !isSelf && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({ type: "delete", user: u })
                              }
                              title="Hapus Akun"
                              className="p-1.5 rounded-[8px] border border-border-gray hover:bg-secondary-soft text-muted-ink hover:text-secondary-coral-dark transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-5 py-3 border-t border-border-gray bg-light-gray/40 flex items-center justify-between text-xs text-muted-ink">
          <span>
            Total <strong>{total}</strong> pengguna • Halaman {page} dari {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-[8px] border border-border-gray bg-pure-white hover:bg-light-gray disabled:opacity-40"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-[8px] border border-border-gray bg-pure-white hover:bg-light-gray disabled:opacity-40"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* User Detail Modal */}
      {(detailTarget || detailLoading) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-deep-charcoal/50"
          onClick={() => setDetailTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-[20px] bg-pure-white border border-border-gray p-6 flex flex-col gap-5 shadow-xl"
          >
            {detailLoading || !detailTarget ? (
              <p className="text-xs text-muted-ink text-center py-8">
                Memuat detail pengguna...
              </p>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={resolveMascotAvatar(detailTarget.user.avatar_url)}
                      alt={detailTarget.user.display_name}
                      className="w-12 h-12 rounded-full object-contain border border-primary-soft p-1"
                    />
                    <div>
                      <h3 className="font-headline font-extrabold text-lg text-deep-charcoal">
                        {detailTarget.user.display_name}
                      </h3>
                      <p className="text-xs text-muted-ink">
                        @{detailTarget.user.username} • {detailTarget.user.email}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailTarget(null)}
                    aria-label="Tutup detail"
                    className="w-8 h-8 rounded-[10px] border border-border-gray flex items-center justify-center text-muted-ink"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-[12px] bg-light-gray/60 p-3">
                    <p className="text-[11px] text-muted-ink">Level</p>
                    <p className="font-bold text-deep-charcoal mt-0.5">
                      {detailTarget.user.skill_level}
                    </p>
                  </div>
                  <div className="rounded-[12px] bg-primary-soft/70 p-3">
                    <p className="text-[11px] text-muted-ink">Total XP</p>
                    <p className="font-mono font-bold text-primary-indigo mt-0.5">
                      {detailTarget.user.total_xp.toLocaleString("id-ID")} XP
                    </p>
                  </div>
                  <div className="rounded-[12px] bg-light-gray/60 p-3">
                    <p className="text-[11px] text-muted-ink">Tantangan</p>
                    <p className="font-mono font-bold text-deep-charcoal mt-0.5">
                      {detailTarget.challengeHistory.length}
                    </p>
                  </div>
                  <div className="rounded-[12px] bg-light-gray/60 p-3">
                    <p className="text-[11px] text-muted-ink">Evaluasi</p>
                    <p className="font-mono font-bold text-deep-charcoal mt-0.5">
                      {detailTarget.evaluations.length}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <h4 className="font-headline font-bold text-xs text-deep-charcoal">
                    Riwayat Tantangan ({detailTarget.challengeHistory.length})
                  </h4>
                  {detailTarget.challengeHistory.length === 0 ? (
                    <p className="text-xs text-muted-ink">Belum ada tantangan selesai.</p>
                  ) : (
                    <div className="max-h-36 overflow-y-auto divide-y divide-border-gray border border-border-gray rounded-[12px]">
                      {detailTarget.challengeHistory.map((ch) => (
                        <div
                          key={ch.id}
                          className="px-3 py-2 text-xs flex items-center justify-between gap-2"
                        >
                          <span className="font-semibold text-deep-charcoal truncate">
                            {ch.challenge_title || ch.challenge_id}
                          </span>
                          <span className="font-mono text-[11px] text-primary-indigo shrink-0">
                            +{ch.xp_understanding + ch.xp_analyzing + ch.xp_speaking} XP
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <h4 className="font-headline font-bold text-xs text-deep-charcoal">
                    Riwayat Evaluasi ({detailTarget.evaluations.length})
                  </h4>
                  {detailTarget.evaluations.length === 0 ? (
                    <p className="text-xs text-muted-ink">Belum ada hasil evaluasi.</p>
                  ) : (
                    <div className="max-h-36 overflow-y-auto divide-y divide-border-gray border border-border-gray rounded-[12px]">
                      {detailTarget.evaluations.map((ev) => (
                        <div
                          key={ev.id}
                          className="px-3 py-2 text-xs flex items-center justify-between gap-2"
                        >
                          <span className="text-deep-charcoal truncate">
                            {ev.content_title} ({ev.competency})
                          </span>
                          <span className="font-mono font-bold text-deep-charcoal shrink-0">
                            {ev.final_score}/100
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <h4 className="font-headline font-bold text-xs text-deep-charcoal">
                    Aktivitas Terbaru ({detailTarget.activities.length})
                  </h4>
                  {detailTarget.activities.length === 0 ? (
                    <p className="text-xs text-muted-ink">Belum ada aktivitas.</p>
                  ) : (
                    <div className="max-h-36 overflow-y-auto divide-y divide-border-gray border border-border-gray rounded-[12px]">
                      {detailTarget.activities.map((act) => (
                        <div key={act.id} className="px-3 py-2 text-xs">
                          <p className="font-semibold text-deep-charcoal">{act.title}</p>
                          <p className="text-[11px] text-muted-ink">{act.detail}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-deep-charcoal/50"
          onClick={() => setEditTarget(null)}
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
                onClick={() => setEditTarget(null)}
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
              <label className="text-xs font-bold text-deep-charcoal">Username</label>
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
                onClick={() => setEditTarget(null)}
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

      {/* Confirmation Dialog (Activate / Deactivate / Delete) */}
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
                {confirmAction.type === "delete"
                  ? "Hapus Akun Pengguna?"
                  : confirmAction.type === "deactivate"
                  ? "Nonaktifkan Akun?"
                  : "Aktifkan Kembali Akun?"}
              </h3>
              <p className="text-xs text-muted-ink mt-1 leading-relaxed">
                {confirmAction.type === "delete"
                  ? `Akun "${confirmAction.user.display_name}" (${confirmAction.user.email}) akan dihapus permanen.`
                  : confirmAction.type === "deactivate"
                  ? `Akun "${confirmAction.user.display_name}" tidak akan bisa masuk sampai diaktifkan kembali.`
                  : `Akun "${confirmAction.user.display_name}" akan dapat masuk kembali ke Scrolio.`}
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
                  confirmAction.type === "delete"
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
    </>
  );
}
