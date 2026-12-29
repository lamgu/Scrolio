"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Compass,
  Edit3,
  Eye,
  FileCheck2,
  FileClock,
  FolderPlus,
  Instagram,
  Layers,
  Menu,
  MessageSquare,
  Plus,
  Search,
  Sliders,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { EnergyIcon } from "@/components/shared/EnergyIcon";
import { QuestIcon } from "@/components/shared/QuestIcon";
import type {
  AdminOverviewData,
  AdminStats,
  Category,
  ContentItem,
  PublicUser,
} from "@/lib/types";
import { ContentFormModal } from "./ContentFormModal";
import { AdminPreviewModal } from "./AdminPreviewModal";
import { EnergyConfigModal } from "./EnergyConfigModal";
import { ScoringConfigModal } from "./ScoringConfigModal";
import { DailyQuestConfigModal } from "./DailyQuestConfigModal";
import { AdminAnimationLabModal } from "./AdminAnimationLabModal";
import {
  AdminSidebar,
  type AdminSection,
  type AdminSystemAction,
} from "./AdminSidebar";
import { AdminOverviewSection } from "./AdminOverviewSection";
import { AdminUsersSection } from "./AdminUsersSection";
import { AdminActivitySection } from "./AdminActivitySection";
import { AdminEvaluationsSection } from "./AdminEvaluationsSection";
import { AdminAuditLogsSection } from "./AdminAuditLogsSection";
import { MascotTrio } from "@/components/shared/ScrolioMascot";
import { logoutSession } from "@/lib/auth-client";

interface AdminDashboardClientProps {
  admin: PublicUser;
  initialSection?: AdminSection;
  initialStats: AdminStats;
  initialOverview: AdminOverviewData;
  initialContents: ContentItem[];
  initialCategories: Category[];
}

const SECTION_META: Record<
  AdminSection,
  { title: string; subtitle: string }
> = {
  overview: {
    title: "Dashboard Overview",
    subtitle: "Ringkasan metrik aktual pengguna, konten, tantangan, dan evaluasi.",
  },
  contents: {
    title: "Content Management",
    subtitle: "Kurasi konten, urutan Discover Feed, dan konfigurasi tantangan.",
  },
  users: {
    title: "User Management",
    subtitle: "Kelola akun pengguna, detail progres, status aktif, dan level.",
  },
  activities: {
    title: "User Activity Monitoring",
    subtitle: "Pantau aktivitas terbaru pengguna, tantangan, dan evaluasi.",
  },
  evaluations: {
    title: "Evaluation Monitoring",
    subtitle: "Tinjau hasil evaluasi AI pengguna secara read-only.",
  },
  "audit-logs": {
    title: "Audit Log",
    subtitle: "Riwayat tindakan administratif pada akun pengguna.",
  },
};

export function AdminDashboardClient({
  admin,
  initialSection = "overview",
  initialStats,
  initialOverview,
  initialContents,
  initialCategories,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [activeSection, setActiveSection] =
    useState<AdminSection>(initialSection);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [overview, setOverview] = useState<AdminOverviewData>(initialOverview);

  const [contents, setContents] = useState<ContentItem[]>(initialContents);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [stats, setStats] = useState<AdminStats>(initialStats);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ContentItem | null>(null);
  const [previewItem, setPreviewItem] = useState<ContentItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContentItem | null>(null);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [energyModalOpen, setEnergyModalOpen] = useState(false);
  const [scoringModalOpen, setScoringModalOpen] = useState(false);
  const [dailyQuestModalOpen, setDailyQuestModalOpen] = useState(false);
  const [animationLabOpen, setAnimationLabOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatDesc, setNewCatDesc] = useState("");
  const [catSubmitting, setCatSubmitting] = useState(false);

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const showToast = useCallback((text: string, type: "success" | "error" = "success") => {
    setToast({ text, type });
    window.setTimeout(() => {
      setToast((current) => (current?.text === text ? null : current));
    }, 3500);
  }, []);

  const refreshOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.overview) setOverview(data.overview);
    } catch {
      // ignore transient refresh failure
    }
  }, []);

  function handleOpenSystemModal(action: AdminSystemAction) {
    if (action === "scoring") setScoringModalOpen(true);
    else if (action === "daily-quests") setDailyQuestModalOpen(true);
    else if (action === "energy") setEnergyModalOpen(true);
    else if (action === "animations") setAnimationLabOpen(true);
  }

  function recalcStats(nextContents: ContentItem[], nextCategories: Category[]) {
    setStats({
      totalContent: nextContents.length,
      publishedContent: nextContents.filter((c) => c.status === "published").length,
      draftContent: nextContents.filter((c) => c.status === "draft").length,
      totalCategories: nextCategories.length,
    });
  }

  const isFiltering =
    statusFilter !== "all" || categoryFilter !== "all" || search.trim().length > 0;

  const filteredContents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contents.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (categoryFilter !== "all" && item.category_id !== categoryFilter) return false;
      if (q) {
        const hay =
          `${item.title} ${item.creator_name} ${item.category_name} ${item.context}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [contents, statusFilter, categoryFilter, search]);

  async function handleMoveOrder(index: number, direction: -1 | 1) {
    if (isFiltering || reordering) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= contents.length) return;

    const nextList = [...contents];
    const [moved] = nextList.splice(index, 1);
    nextList.splice(targetIndex, 0, moved);

    // Optimistic update with sequential sort_order
    const optimistic = nextList.map((item, idx) => ({
      ...item,
      sort_order: idx + 1,
    }));
    setContents(optimistic);
    setReordering(true);

    try {
      const res = await fetch("/api/admin/contents/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: optimistic.map((c) => c.id) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setContents(contents);
        showToast(data.error || "Gagal mengubah urutan feed.", "error");
        return;
      }
      setContents(data.items);
      showToast("Urutan Discover Feed diperbarui.");
    } catch {
      setContents(contents);
      showToast("Gagal terhubung ke server.", "error");
    } finally {
      setReordering(false);
    }
  }

  async function handleToggleStatus(item: ContentItem) {
    const nextStatus = item.status === "published" ? "draft" : "published";
    setTogglingId(item.id);
    try {
      const res = await fetch(`/api/admin/contents/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal mengubah status konten.", "error");
        return;
      }
      const updatedList = contents.map((c) => (c.id === item.id ? data.item : c));
      setContents(updatedList);
      recalcStats(updatedList, categories);
      showToast(
        nextStatus === "published"
          ? "Konten dipublikasikan ke Discover Feed."
          : "Konten dikembalikan ke Draft."
      );
    } catch {
      showToast("Gagal terhubung ke server.", "error");
    } finally {
      setTogglingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/contents/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        showToast(data.error || "Gagal menghapus konten.", "error");
        return;
      }
      const updatedList = contents.filter((c) => c.id !== deleteTarget.id);
      setContents(updatedList);
      recalcStats(updatedList, categories);
      setDeleteTarget(null);
      showToast("Konten berhasil dihapus.");
    } catch {
      showToast("Gagal terhubung ke server.", "error");
    } finally {
      setDeleting(false);
    }
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setCatSubmitting(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCatName.trim(),
          description: newCatDesc.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal menambah kategori.", "error");
        return;
      }
      const nextCats = [...categories, data.item].sort((a, b) =>
        a.name.localeCompare(b.name)
      );
      setCategories(nextCats);
      recalcStats(contents, nextCats);
      setNewCatName("");
      setNewCatDesc("");
      setCatModalOpen(false);
      showToast(`Kategori "${data.item.name}" berhasil ditambahkan.`);
    } catch {
      showToast("Gagal terhubung ke server.", "error");
    } finally {
      setCatSubmitting(false);
    }
  }

  async function handleLogout() {
    await logoutSession();
    router.push("/login");
    router.refresh();
  }

  function handleSavedContent(saved: ContentItem, isEdit: boolean) {
    const nextList = isEdit
      ? contents.map((c) => (c.id === saved.id ? saved : c))
      : [...contents, saved];

    nextList.sort((a, b) => a.sort_order - b.sort_order);

    setContents(nextList);
    recalcStats(nextList, categories);
    setFormOpen(false);
    setEditingItem(null);
    showToast(
      isEdit
        ? "Perubahan konten tersimpan."
        : saved.status === "published"
        ? "Konten baru berhasil dipublikasikan ke Discover Feed."
        : "Konten baru tersimpan sebagai Draft."
    );
  }

  return (
    <div className="min-h-screen bg-light-gray/55 flex">
      <AdminSidebar
        admin={admin}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onOpenSystemModal={handleOpenSystemModal}
        onLogout={handleLogout}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-pure-white/95 backdrop-blur-sm border-b border-border-gray">
          <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Buka menu sidebar"
                className="lg:hidden w-9 h-9 rounded-[10px] border border-border-gray bg-pure-white flex items-center justify-center text-deep-charcoal"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="font-headline font-extrabold text-base sm:text-lg text-deep-charcoal truncate">
                  {SECTION_META[activeSection].title}
                </h1>
                <p className="text-[11px] text-muted-ink truncate hidden sm:block">
                  {SECTION_META[activeSection].subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[12px] border border-border-gray bg-pure-white hover:bg-warm-cream text-xs font-headline font-bold text-deep-charcoal transition-colors"
              >
                <Compass className="w-3.5 h-3.5 text-primary-indigo" />
                <span className="hidden sm:inline">Discover Feed</span>
              </Link>

              <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-light-gray border border-border-gray">
                <span className="w-2 h-2 rounded-full bg-mint-dark" />
                <span className="text-xs font-semibold text-deep-charcoal">
                  {admin.display_name}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Main Container */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
          {/* Toast Feedback */}
          {toast && (
            <div
              role="status"
              className={`rounded-[14px] px-4 py-3 border text-sm font-medium flex items-center justify-between gap-3 ${
                toast.type === "error"
                  ? "bg-secondary-soft border-secondary-coral/40 text-deep-charcoal"
                  : "bg-tertiary-soft border-mint-accent text-deep-charcoal"
              }`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-mint-dark shrink-0" />
                <span>{toast.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Tutup notifikasi"
                className="text-muted-ink hover:text-deep-charcoal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {activeSection === "overview" && (
            <AdminOverviewSection
              overview={overview}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === "users" && (
            <AdminUsersSection
              currentAdmin={admin}
              onNotify={showToast}
              onDataChanged={refreshOverview}
            />
          )}

          {activeSection === "activities" && <AdminActivitySection />}

          {activeSection === "evaluations" && <AdminEvaluationsSection />}

          {activeSection === "audit-logs" && <AdminAuditLogsSection />}

          {activeSection === "contents" && (
            <>
              {/* Simple Summary Stat Cards (4 Metrics) */}
              <section
                aria-label="Ringkasan Konten"
                className="grid grid-cols-2 lg:grid-cols-4 gap-4"
              >
          <div className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-muted-ink">Total Content</p>
              <p className="font-mono font-semibold text-2xl text-deep-charcoal mt-1 tabular-nums">
                {stats.totalContent}
              </p>
            </div>
            <span className="w-10 h-10 rounded-[12px] bg-primary-soft text-primary-indigo flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </span>
          </div>

          <div className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-muted-ink">Published Content</p>
              <p className="font-mono font-semibold text-2xl text-mint-dark mt-1 tabular-nums">
                {stats.publishedContent}
              </p>
            </div>
            <span className="w-10 h-10 rounded-[12px] bg-tertiary-soft text-mint-dark flex items-center justify-center shrink-0">
              <FileCheck2 className="w-5 h-5" />
            </span>
          </div>

          <div className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-muted-ink">Draft Content</p>
              <p className="font-mono font-semibold text-2xl text-deep-charcoal mt-1 tabular-nums">
                {stats.draftContent}
              </p>
            </div>
            <span className="w-10 h-10 rounded-[12px] bg-warning-soft text-deep-charcoal flex items-center justify-center shrink-0">
              <FileClock className="w-5 h-5" />
            </span>
          </div>

          <div className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-muted-ink">Total Categories</p>
              <p className="font-mono font-semibold text-2xl text-deep-charcoal mt-1 tabular-nums">
                {stats.totalCategories}
              </p>
            </div>
            <span className="w-10 h-10 rounded-[12px] bg-secondary-soft text-secondary-coral-dark flex items-center justify-center shrink-0">
              <Tag className="w-5 h-5" />
            </span>
          </div>
        </section>

        {/* Content Management Section */}
        <section className="rounded-[20px] border border-border-gray bg-pure-white overflow-hidden">
          {/* Toolbar */}
          <div className="p-5 border-b border-border-gray flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h1 className="font-headline font-extrabold text-lg text-deep-charcoal">
                Content Management &amp; Urutan Feed
              </h1>
              <p className="text-xs text-muted-ink mt-0.5">
                Discover Feed hanya menampilkan konten <strong>Published</strong> yang
                diinput dan diurutkan oleh Admin di sini.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setDailyQuestModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] border border-mint-accent bg-tertiary-soft/75 hover:bg-tertiary-soft text-xs font-headline font-bold text-mint-dark transition-colors"
              >
                <QuestIcon className="w-4 h-4" />
                <span>Daily Quest</span>
              </button>

              <button
                type="button"
                onClick={() => setScoringModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] border border-primary-indigo/30 bg-primary-soft/75 hover:bg-primary-soft text-xs font-headline font-bold text-primary-indigo transition-colors"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Scoring Configuration</span>
              </button>

              <button
                type="button"
                onClick={() => setEnergyModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] border border-border-gray bg-warning-soft/70 hover:bg-warning-soft text-xs font-headline font-bold text-deep-charcoal transition-colors"
              >
                <EnergyIcon className="w-4 h-4" />
                <span>Energi</span>
              </button>

              <button
                type="button"
                onClick={() => setCatModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[12px] border border-border-gray bg-pure-white hover:bg-warm-cream text-xs font-headline font-bold text-deep-charcoal transition-colors"
              >
                <FolderPlus className="w-4 h-4 text-primary-indigo" />
                <span>Tambah Kategori</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setFormOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[12px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs border-b-2 border-primary-indigo-dark transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Konten</span>
              </button>
            </div>
          </div>

          {/* Search & Filter Row */}
          <div className="px-5 py-3.5 bg-light-gray/40 border-b border-border-gray flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-subtle-ink absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari judul, creator, atau konteks..."
                className="w-full pl-9 pr-3 py-2 rounded-[10px] border border-border-gray bg-pure-white text-xs text-deep-charcoal focus:outline-none focus:ring-2 focus:ring-primary-indigo/25 focus:border-primary-indigo"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-[10px] border border-border-gray bg-pure-white p-0.5">
                {(["all", "published", "draft"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`px-3 py-1 rounded-[8px] text-xs font-semibold transition-colors ${
                      statusFilter === tab
                        ? "bg-primary-indigo text-pure-white"
                        : "text-muted-ink hover:text-deep-charcoal"
                    }`}
                  >
                    {tab === "all"
                      ? "Semua"
                      : tab === "published"
                      ? "Published"
                      : "Draft"}
                  </button>
                ))}
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter kategori"
                className="px-3 py-1.5 rounded-[10px] border border-border-gray bg-pure-white text-xs font-medium text-deep-charcoal focus:outline-none focus:border-primary-indigo"
              >
                <option value="all">Semua Kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isFiltering && contents.length > 1 && (
            <div className="px-5 py-2 bg-warm-cream border-b border-border-gray text-[11px] text-muted-ink">
              Reset filter pencarian/status untuk mengubah urutan posisi konten dengan
              tombol panah ↑/↓.
            </div>
          )}

          {/* Content Table */}
          {filteredContents.length === 0 ? (
            <div className="p-12 text-center flex flex-col items-center gap-3">
              <MascotTrio size="sm" />
              <div>
                <p className="font-headline font-bold text-base text-deep-charcoal">
                  {contents.length === 0
                    ? "Belum ada konten yang diinput Admin"
                    : "Tidak ada konten yang cocok dengan filter"}
                </p>
                <p className="text-xs text-muted-ink max-w-sm mt-1">
                  {contents.length === 0
                    ? "Klik \"Tambah Konten\" untuk memasukkan URL Instagram, konteks, dan komentar pilihan pertama kamu."
                    : "Coba ubah filter status, kategori, atau kata kunci pencarian."}
                </p>
              </div>
              {contents.length === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingItem(null);
                    setFormOpen(true);
                  }}
                  className="mt-1 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[12px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs border-b-2 border-primary-indigo-dark"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Konten Pertama</span>
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-gray bg-light-gray/30 text-[11px] font-headline font-bold text-muted-ink">
                    <th className="py-3 px-4 w-28">Urutan</th>
                    <th className="py-3 px-4">Konten &amp; Komentar Pilihan</th>
                    <th className="py-3 px-4">Kategori &amp; Level</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-gray text-sm">
                  {filteredContents.map((item, idx) => (
                    <tr
                      key={item.id}
                      role="link"
                      tabIndex={0}
                      onClick={() => router.push(`/admin/contents/${item.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          router.push(`/admin/contents/${item.id}`);
                        }
                      }}
                      className="group cursor-pointer hover:bg-warm-cream/55 transition-colors focus:outline-none focus:bg-primary-soft/35"
                    >
                      {/* Sort Order Controls */}
                      <td
                        className="py-3.5 px-4 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center justify-center min-w-[30px] h-7 px-2 rounded-[8px] bg-light-gray border border-border-gray font-mono text-xs font-semibold text-deep-charcoal tabular-nums">
                            #{item.sort_order}
                          </span>
                          <div className="flex flex-col gap-0.5">
                            <button
                              type="button"
                              disabled={isFiltering || reordering || idx === 0}
                              onClick={() => handleMoveOrder(idx, -1)}
                              title="Naikkan urutan di Discover Feed"
                              aria-label="Naikkan urutan"
                              className="w-6 h-5 rounded border border-border-gray bg-pure-white hover:bg-primary-soft hover:text-primary-indigo text-muted-ink flex items-center justify-center disabled:opacity-35"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={
                                isFiltering ||
                                reordering ||
                                idx === filteredContents.length - 1
                              }
                              onClick={() => handleMoveOrder(idx, 1)}
                              title="Turunkan urutan di Discover Feed"
                              aria-label="Turunkan urutan"
                              className="w-6 h-5 rounded border border-border-gray bg-pure-white hover:bg-primary-soft hover:text-primary-indigo text-muted-ink flex items-center justify-center disabled:opacity-35"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </td>

                      {/* Content Info & Curated Comments Count */}
                      <td className="py-3.5 px-4 max-w-md">
                        <div className="flex flex-col gap-1">
                          <span className="font-headline font-bold text-sm text-deep-charcoal group-hover:text-primary-indigo transition-colors line-clamp-1">
                            {item.title}
                          </span>
                          <div className="flex items-center gap-2 text-xs text-muted-ink flex-wrap">
                            <span className="font-medium text-deep-charcoal">
                              {item.creator_name}
                            </span>
                            <span>•</span>
                            <a
                              href={item.instagram_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-primary-indigo hover:underline truncate max-w-[200px]"
                            >
                              <Instagram className="w-3 h-3 shrink-0" />
                              <span className="truncate">{item.instagram_url}</span>
                            </a>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1 text-deep-charcoal font-medium">
                              <MessageSquare className="w-3 h-3 text-primary-indigo" />
                              {item.selected_comments.length} komentar pilihan
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex flex-col gap-1 items-start">
                          <span className="px-2.5 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-[11px] font-bold">
                            {item.category_name}
                          </span>
                          <span className="text-xs text-muted-ink">
                            {item.difficulty} • +{item.xp_reward} XP
                          </span>
                        </div>
                      </td>

                      <td
                        className="py-3.5 px-4 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={togglingId === item.id}
                          onClick={() => handleToggleStatus(item)}
                          title="Klik untuk ubah status Draft / Published"
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-colors disabled:opacity-50 ${
                            item.status === "published"
                              ? "bg-tertiary-soft text-mint-dark border-mint-accent hover:bg-mint-accent"
                              : "bg-warning-soft text-deep-charcoal border-soft-yellow hover:bg-soft-yellow/60"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.status === "published"
                                ? "bg-mint-dark"
                                : "bg-deep-charcoal"
                            }`}
                          />
                          <span>
                            {togglingId === item.id
                              ? "Menyimpan..."
                              : item.status === "published"
                              ? "Published"
                              : "Draft"}
                          </span>
                        </button>
                      </td>

                      <td
                        className="py-3.5 px-5 whitespace-nowrap text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/admin/contents/${item.id}`}
                            title="Buka Detail & Edit Konten"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] border border-border-gray bg-pure-white hover:bg-primary-soft hover:text-primary-indigo text-xs font-semibold text-deep-charcoal transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span className="hidden xl:inline">Detail</span>
                          </Link>

                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            title="Hapus konten"
                            className="inline-flex items-center justify-center w-8 h-8 rounded-[10px] border border-border-gray bg-pure-white hover:bg-secondary-soft hover:border-secondary-coral/40 text-muted-ink hover:text-secondary-coral-dark transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
            </>
          )}
      </main>
      </div>

      {/* Add / Edit Content Modal */}
      <ContentFormModal
        open={formOpen}
        editingItem={editingItem}
        nextSortOrder={contents.length + 1}
        categories={categories}
        onClose={() => {
          setFormOpen(false);
          setEditingItem(null);
        }}
        onSaved={handleSavedContent}
      />

      {/* Live Preview Modal */}
      <AdminPreviewModal
        item={previewItem}
        onClose={() => setPreviewItem(null)}
      />

      {/* Add Category Modal */}
      {catModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-deep-charcoal/50"
          onClick={() => setCatModalOpen(false)}
        >
          <form
            onSubmit={handleAddCategory}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[20px] bg-pure-white border border-border-gray p-5 flex flex-col gap-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline font-extrabold text-base text-deep-charcoal">
                Tambah Kategori Baru
              </h2>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="w-7 h-7 rounded-full bg-light-gray flex items-center justify-center text-muted-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="cat-name"
                className="font-headline font-bold text-xs text-deep-charcoal"
              >
                Nama Kategori *
              </label>
              <input
                id="cat-name"
                type="text"
                required
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Contoh: Public Policy"
                className="px-3 py-2 rounded-[10px] border border-border-gray text-sm"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="cat-desc"
                className="font-headline font-bold text-xs text-deep-charcoal"
              >
                Deskripsi Singkat
              </label>
              <textarea
                id="cat-desc"
                rows={2}
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                placeholder="Fokus isu untuk kategori ini..."
                className="px-3 py-2 rounded-[10px] border border-border-gray text-sm"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="px-3.5 py-2 rounded-[10px] border border-border-gray text-xs font-semibold text-muted-ink"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={catSubmitting}
                className="px-4 py-2 rounded-[10px] bg-primary-indigo text-pure-white font-headline font-bold text-xs disabled:opacity-60"
              >
                {catSubmitting ? "Menyimpan..." : "Simpan Kategori"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Admin Energy System Configuration Modal */}
      <EnergyConfigModal
        open={energyModalOpen}
        onClose={() => setEnergyModalOpen(false)}
        onSaved={(cfg) =>
          showToast(
            `Pengaturan energi tersimpan (Max ${cfg.maxEnergy}, Biaya ${cfg.challengeCost}, Pulih ${cfg.recoveryIntervalMinutes} menit).`
          )
        }
      />

      {/* Admin Versioned Scoring Configuration Modal */}
      <ScoringConfigModal
        open={scoringModalOpen}
        onClose={() => setScoringModalOpen(false)}
        onDraftSaved={() =>
          showToast("Draft Scoring Configuration berhasil disimpan.")
        }
        onPublished={(ver) =>
          showToast(
            `Scoring Configuration v${ver} dipublikasikan ke AI Evaluation & How to Play.`
          )
        }
      />

      {/* Admin Daily Quest Configuration Modal */}
      <DailyQuestConfigModal
        open={dailyQuestModalOpen}
        onClose={() => setDailyQuestModalOpen(false)}
        onChanged={(msg) => showToast(msg)}
      />

      {/* Admin Animation Testing Lab Modal */}
      <AdminAnimationLabModal
        open={animationLabOpen}
        onClose={() => setAnimationLabOpen(false)}
      />

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-deep-charcoal/50"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[20px] bg-pure-white border border-border-gray p-5 flex flex-col gap-4 shadow-xl"
          >
            <div>
              <h2 className="font-headline font-extrabold text-base text-deep-charcoal">
                Hapus Konten Ini?
              </h2>
              <p className="text-xs text-muted-ink mt-1 leading-relaxed">
                Konten <strong>&ldquo;{deleteTarget.title}&rdquo;</strong> akan dihapus
                secara permanen dari database dan tidak lagi tampil di Discover Feed.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-[10px] border border-border-gray text-xs font-semibold text-muted-ink hover:bg-light-gray"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-[10px] bg-secondary-coral hover:bg-secondary-coral-dark text-deep-charcoal font-headline font-bold text-xs transition-colors disabled:opacity-60"
              >
                {deleting ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
