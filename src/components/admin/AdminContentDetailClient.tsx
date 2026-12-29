"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Bookmark,
  Brain,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  Heart,
  Instagram,
  Loader2,
  MessageCircle,
  MessageSquare,
  Play,
  Plus,
  Save,
  Send,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { XpIcon } from "@/components/shared/XpIcon";
import type {
  Category,
  ContentItem,
  ContentStatus,
  DifficultyLevel,
  SelectedComment,
} from "@/lib/types";
import {
  contentAssessmentConfigSchema,
  type ContentAssessmentConfig,
} from "@/lib/assessment-config";
import { parseInstagramUrl } from "@/lib/instagram";
import { InstagramEmbed } from "@/components/shared/InstagramEmbed";
import { AssessmentConfigEditor } from "./AssessmentConfigEditor";

interface ContentEngagementStats {
  completedAttempts: number;
  uniqueLearners: number;
  totalEvaluations: number;
  avgUnderstanding: number;
  avgAnalyzing: number;
  avgSpeaking: number;
}

interface AdminContentDetailClientProps {
  initialItem: ContentItem;
  initialAssessmentConfig: ContentAssessmentConfig;
  categories: Category[];
  stats: ContentEngagementStats;
}

type DetailTab = "content" | "assessment";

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

export function AdminContentDetailClient({
  initialItem,
  initialAssessmentConfig,
  categories,
  stats,
}: AdminContentDetailClientProps) {
  const router = useRouter();

  const [item, setItem] = useState<ContentItem>(initialItem);
  const [activeTab, setActiveTab] = useState<DetailTab>("content");

  // Editable form state
  const [instagramUrl, setInstagramUrl] = useState(initialItem.instagram_url);
  const [title, setTitle] = useState(initialItem.title);
  const [thumbnailUrl, setThumbnailUrl] = useState(
    initialItem.thumbnail_url || ""
  );
  const [creatorName, setCreatorName] = useState(initialItem.creator_name);
  const [categoryId, setCategoryId] = useState(initialItem.category_id);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(
    initialItem.difficulty
  );
  const [context, setContext] = useState(initialItem.context);
  const [xpReward, setXpReward] = useState<number>(initialItem.xp_reward);
  const [sortOrder, setSortOrder] = useState<number>(initialItem.sort_order);
  const [status, setStatus] = useState<ContentStatus>(initialItem.status);
  const [comments, setComments] = useState<SelectedComment[]>(
    initialItem.selected_comments || []
  );
  const [questions, setQuestions] = useState<string[]>(
    initialItem.challenge_questions || []
  );
  const [assessmentConfig, setAssessmentConfig] =
    useState<ContentAssessmentConfig>(initialAssessmentConfig);

  const [saving, setSaving] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const parsedIg = parseInstagramUrl(instagramUrl);
  const handle = (creatorName || "scrolio").replace(/^@/, "");
  const initials = handle.slice(0, 2).toUpperCase();

  function addComment() {
    setComments((prev) => [
      ...prev,
      { author: "", text: "", perspective: "" },
    ]);
  }

  function updateComment(
    idx: number,
    field: keyof SelectedComment,
    val: string
  ) {
    setComments((prev) =>
      prev.map((c, i) => (i === idx ? { ...c, [field]: val } : c))
    );
  }

  function removeComment(idx: number) {
    setComments((prev) => prev.filter((_, i) => i !== idx));
  }

  function addQuestion() {
    setQuestions((prev) => [...prev, ""]);
  }

  function updateQuestion(idx: number, val: string) {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? val : q)));
  }

  function removeQuestion(idx: number) {
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSaveAll(e?: React.FormEvent) {
    e?.preventDefault();
    if (saving) return;
    setNotice(null);

    if (!parsedIg.valid) {
      setNotice({
        type: "error",
        text: "Masukkan URL postingan, reel, atau TV Instagram yang valid.",
      });
      setActiveTab("content");
      return;
    }

    const cleanedAssessment: ContentAssessmentConfig = {
      ...assessmentConfig,
      questions: assessmentConfig.questions.map((q) => ({
        ...q,
        keyPoints: q.keyPoints.map((k) => k.trim()).filter(Boolean),
        alternativeAnswers: q.alternativeAnswers
          .map((a) => a.trim())
          .filter(Boolean),
      })),
    };

    const assessmentCheck =
      contentAssessmentConfigSchema.safeParse(cleanedAssessment);
    if (!assessmentCheck.success) {
      setActiveTab("assessment");
      setNotice({
        type: "error",
        text:
          assessmentCheck.error.issues[0]?.message ||
          "Periksa kembali bobot rubrik AI (total setiap tahap harus 100%).",
      });
      return;
    }

    setSaving(true);
    try {
      const cleanedComments = comments
        .map((c) => ({
          author: c.author.trim(),
          text: c.text.trim(),
          perspective: c.perspective?.trim() || undefined,
        }))
        .filter((c) => c.author.length > 0 && c.text.length > 0);

      const cleanedQuestions = questions.map((q) => q.trim()).filter(Boolean);

      const res = await fetch(`/api/admin/contents/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instagram_url: instagramUrl.trim(),
          title: title.trim(),
          thumbnail_url: thumbnailUrl.trim(),
          creator_name: creatorName.trim(),
          category_id: categoryId,
          difficulty,
          context: context.trim(),
          xp_reward: Number(xpReward) || 100,
          sort_order: Math.max(1, Number(sortOrder) || 1),
          status,
          selected_comments: cleanedComments,
          challenge_questions: cleanedQuestions,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setNotice({
          type: "error",
          text: data.error || "Gagal menyimpan perubahan konten.",
        });
        return;
      }

      const assessRes = await fetch(`/api/admin/contents/${item.id}/assessment`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: assessmentCheck.data }),
      });
      const assessData = await assessRes.json();
      if (!assessRes.ok) {
        setNotice({
          type: "error",
          text:
            assessData.error ||
            "Konten tersimpan, tetapi konfigurasi rubrik AI gagal disimpan.",
        });
        return;
      }

      if (data.item) {
        setItem(data.item);
        setComments(data.item.selected_comments || []);
        setQuestions(data.item.challenge_questions || []);
      }
      if (assessData.config) {
        setAssessmentConfig(assessData.config);
      }

      setNotice({
        type: "success",
        text: "Perubahan konten dan konfigurasi rubrik AI berhasil disimpan.",
      });
      router.refresh();
    } catch {
      setNotice({
        type: "error",
        text: "Tidak dapat terhubung ke server.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickToggleStatus() {
    if (togglingStatus || saving) return;
    const nextStatus: ContentStatus =
      status === "published" ? "draft" : "published";
    setTogglingStatus(true);
    setNotice(null);

    try {
      const res = await fetch(`/api/admin/contents/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({
          type: "error",
          text: data.error || "Gagal mengubah status publikasi.",
        });
        return;
      }
      setStatus(nextStatus);
      if (data.item) setItem(data.item);
      setNotice({
        type: "success",
        text:
          nextStatus === "published"
            ? "Konten sekarang berstatus Published di Discover Feed."
            : "Konten dikembalikan ke status Draft.",
      });
      router.refresh();
    } catch {
      setNotice({ type: "error", text: "Gagal terhubung ke server." });
    } finally {
      setTogglingStatus(false);
    }
  }

  async function handleConfirmDelete() {
    if (deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/contents/${item.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setNotice({
          type: "error",
          text: data.error || "Gagal menghapus konten.",
        });
        setDeleteOpen(false);
        return;
      }
      router.push("/admin?section=contents");
      router.refresh();
    } catch {
      setNotice({ type: "error", text: "Gagal terhubung ke server." });
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  const activeCategoryName =
    categories.find((c) => c.id === categoryId)?.name || item.category_name;

  return (
    <div className="min-h-screen bg-light-gray/40 pb-16">
      {/* Sticky Top Action Bar */}
      <header className="sticky top-0 z-30 border-b border-border-gray bg-pure-white/95 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/admin?section=contents"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[12px] border border-border-gray bg-pure-white hover:bg-warm-cream text-xs font-headline font-bold text-deep-charcoal transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4 text-primary-indigo" />
              <span>Content Management</span>
            </Link>

            <div className="hidden md:flex items-center gap-1.5 text-xs text-muted-ink truncate">
              <span>/</span>
              <span className="font-mono font-bold text-deep-charcoal">
                #{sortOrder}
              </span>
              <span className="truncate">{title || item.title}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={togglingStatus || saving}
              onClick={() => void handleQuickToggleStatus()}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[12px] text-xs font-headline font-bold border transition-colors disabled:opacity-55 ${
                status === "published"
                  ? "bg-tertiary-soft text-mint-dark border-mint-accent hover:bg-mint-accent"
                  : "bg-warning-soft text-deep-charcoal border-soft-yellow hover:bg-soft-yellow/60"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  status === "published" ? "bg-mint-dark" : "bg-deep-charcoal"
                }`}
              />
              <span>
                {togglingStatus
                  ? "..."
                  : status === "published"
                  ? "Published"
                  : "Draft"}
              </span>
            </button>

            <Link
              href={`/challenge/${item.id}`}
              target="_blank"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-[12px] border border-border-gray bg-pure-white hover:bg-primary-soft hover:text-primary-indigo text-xs font-headline font-bold text-deep-charcoal transition-colors"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Uji Challenge</span>
            </Link>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveAll()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[12px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs border-b-2 border-primary-indigo-dark transition-colors disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Simpan</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              aria-label="Hapus konten"
              title="Hapus konten"
              className="inline-flex items-center justify-center w-9 h-9 rounded-[12px] border border-secondary-coral/40 bg-secondary-soft hover:bg-secondary-coral/25 text-secondary-coral-dark transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 flex flex-col gap-6">
        {/* Feedback Banner */}
        {notice && (
          <div
            role="status"
            className={`rounded-[14px] border px-4 py-3 text-xs font-semibold flex items-center justify-between gap-2 ${
              notice.type === "error"
                ? "border-secondary-coral/50 bg-secondary-soft text-secondary-coral-dark"
                : "border-mint-accent bg-tertiary-soft text-mint-dark"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {notice.type === "error" ? (
                <AlertCircle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{notice.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Content Header + Engagement Stats */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex flex-col gap-1">
            <span className="text-[11px] font-headline font-bold uppercase tracking-wider text-muted-ink">
              Kategori &amp; Level
            </span>
            <p className="font-headline font-extrabold text-sm text-deep-charcoal truncate mt-0.5">
              {activeCategoryName}
            </p>
            <span className="text-[11px] text-muted-ink">
              {difficulty} • +{xpReward} XP
            </span>
          </div>

          <div className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex flex-col gap-1">
            <span className="text-[11px] font-headline font-bold uppercase tracking-wider text-muted-ink">
              Penyelesaian Tantangan
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              <Users className="w-4 h-4 text-primary-indigo" />
              <span className="font-mono font-extrabold text-lg text-deep-charcoal tabular-nums">
                {stats.completedAttempts}
              </span>
            </div>
            <span className="text-[11px] text-muted-ink">
              {stats.uniqueLearners} pengguna unik
            </span>
          </div>

          <div className="rounded-[18px] border border-primary-indigo/25 bg-primary-soft/45 p-4 flex flex-col gap-1">
            <span className="text-[11px] font-headline font-bold uppercase tracking-wider text-primary-indigo">
              Rata-rata Skor AI
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              <Award className="w-4 h-4 text-primary-indigo" />
              <span className="font-mono font-extrabold text-sm text-deep-charcoal tabular-nums">
                {stats.totalEvaluations > 0
                  ? `${stats.avgUnderstanding} / ${stats.avgAnalyzing} / ${stats.avgSpeaking}`
                  : "Belum ada"}
              </span>
            </div>
            <span className="text-[10.5px] text-muted-ink">
              Tilo / Bibi / Jupi ({stats.totalEvaluations} eval)
            </span>
          </div>

          <div className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex flex-col gap-1">
            <span className="text-[11px] font-headline font-bold uppercase tracking-wider text-muted-ink">
              Metadata Konten
            </span>
            <span className="font-mono text-xs font-bold text-deep-charcoal mt-0.5 truncate">
              {item.id}
            </span>
            <span className="text-[10.5px] text-muted-ink">
              Diperbarui: {formatDateTime(item.updated_at)}
            </span>
          </div>
        </section>

        {/* Main 2-Column Workspace: Editor (Left) + Live Feed Preview (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Tabbed Detail Editor */}
          <form
            onSubmit={handleSaveAll}
            className="lg:col-span-7 rounded-[22px] border border-border-gray bg-pure-white overflow-hidden flex flex-col"
          >
            {/* Tabs */}
            <div className="px-5 pt-4 border-b border-border-gray flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("content")}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-headline font-bold border-b-2 transition-colors ${
                  activeTab === "content"
                    ? "border-primary-indigo text-primary-indigo"
                    : "border-transparent text-muted-ink hover:text-deep-charcoal"
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>Detail &amp; Edit Konten</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("assessment")}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-headline font-bold border-b-2 transition-colors ${
                  activeTab === "assessment"
                    ? "border-primary-indigo text-primary-indigo"
                    : "border-transparent text-muted-ink hover:text-deep-charcoal"
                }`}
              >
                <Brain className="w-4 h-4" />
                <span>Rubrik &amp; Penilaian AI</span>
              </button>
            </div>

            <div className="p-5 sm:p-6 flex flex-col gap-5">
              {activeTab === "content" ? (
                <>
                  {/* Instagram URL */}
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="detail-ig-url"
                      className="text-xs font-headline font-bold text-deep-charcoal flex items-center gap-1.5"
                    >
                      <Instagram className="w-3.5 h-3.5 text-primary-indigo" />
                      <span>Instagram Post URL</span>
                    </label>
                    <input
                      id="detail-ig-url"
                      type="url"
                      required
                      value={instagramUrl}
                      onChange={(e) => setInstagramUrl(e.target.value)}
                      placeholder="https://www.instagram.com/p/SHORTCODE/"
                      className="w-full px-3.5 py-2.5 rounded-[12px] border border-border-gray text-sm focus:outline-none focus:ring-2 focus:ring-primary-indigo/25"
                    />
                  </div>

                  {/* Title */}
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="detail-title"
                      className="text-xs font-headline font-bold text-deep-charcoal"
                    >
                      Judul Konten
                    </label>
                    <input
                      id="detail-title"
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-[12px] border border-border-gray text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary-indigo/25"
                    />
                  </div>

                  {/* Creator & Thumbnail */}
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="detail-creator"
                        className="text-xs font-headline font-bold text-deep-charcoal"
                      >
                        Creator / Sumber
                      </label>
                      <input
                        id="detail-creator"
                        type="text"
                        required
                        value={creatorName}
                        onChange={(e) => setCreatorName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-[12px] border border-border-gray text-sm focus:outline-none focus:ring-2 focus:ring-primary-indigo/25"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="detail-thumb"
                        className="text-xs font-headline font-bold text-deep-charcoal"
                      >
                        URL Thumbnail (Opsional)
                      </label>
                      <input
                        id="detail-thumb"
                        type="text"
                        value={thumbnailUrl}
                        onChange={(e) => setThumbnailUrl(e.target.value)}
                        placeholder="Kosongkan untuk embed IG resmi"
                        className="w-full px-3.5 py-2.5 rounded-[12px] border border-border-gray text-sm focus:outline-none focus:ring-2 focus:ring-primary-indigo/25"
                      />
                    </div>
                  </div>

                  {/* Category, Difficulty, Sort Order, XP, Status */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="flex flex-col gap-1.5 col-span-2 sm:col-span-2">
                      <label
                        htmlFor="detail-category"
                        className="text-xs font-headline font-bold text-deep-charcoal"
                      >
                        Kategori
                      </label>
                      <select
                        id="detail-category"
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-[12px] border border-border-gray bg-pure-white text-xs font-semibold text-deep-charcoal"
                      >
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="detail-difficulty"
                        className="text-xs font-headline font-bold text-deep-charcoal"
                      >
                        Level
                      </label>
                      <select
                        id="detail-difficulty"
                        value={difficulty}
                        onChange={(e) =>
                          setDifficulty(e.target.value as DifficultyLevel)
                        }
                        className="w-full px-3 py-2.5 rounded-[12px] border border-border-gray bg-pure-white text-xs font-semibold text-deep-charcoal"
                      >
                        <option value="Beginner">Beginner</option>
                        <option value="Intermediate">Intermediate</option>
                        <option value="Advanced">Advanced</option>
                      </select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="detail-order"
                        className="text-xs font-headline font-bold text-deep-charcoal"
                      >
                        Urutan
                      </label>
                      <input
                        id="detail-order"
                        type="number"
                        min={1}
                        max={9999}
                        value={sortOrder}
                        onChange={(e) => setSortOrder(Number(e.target.value))}
                        className="w-full px-3 py-2.5 rounded-[12px] border border-border-gray text-xs font-mono font-bold text-deep-charcoal"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="detail-xp"
                        className="text-xs font-headline font-bold text-deep-charcoal flex items-center gap-1"
                      >
                        <XpIcon className="w-4 h-4" />
                        <span>Reward XP</span>
                      </label>
                      <input
                        id="detail-xp"
                        type="number"
                        min={10}
                        max={500}
                        value={xpReward}
                        onChange={(e) => setXpReward(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 rounded-[12px] border border-border-gray text-xs font-mono font-bold text-deep-charcoal"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="detail-status"
                        className="text-xs font-headline font-bold text-deep-charcoal"
                      >
                        Status Publikasi
                      </label>
                      <select
                        id="detail-status"
                        value={status}
                        onChange={(e) =>
                          setStatus(e.target.value as ContentStatus)
                        }
                        className="w-full px-3 py-2.5 rounded-[12px] border border-border-gray bg-pure-white text-xs font-semibold text-deep-charcoal"
                      >
                        <option value="published">Published</option>
                        <option value="draft">Draft</option>
                      </select>
                    </div>
                  </div>

                  {/* Short Context */}
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="detail-context"
                      className="text-xs font-headline font-bold text-deep-charcoal"
                    >
                      Konteks Singkat / Deskripsi Isu
                    </label>
                    <textarea
                      id="detail-context"
                      rows={3}
                      required
                      value={context}
                      onChange={(e) => setContext(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-[12px] border border-border-gray text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary-indigo/25"
                    />
                  </div>

                  {/* Curated Selected Comments */}
                  <div className="flex flex-col gap-3 pt-3 border-t border-border-gray">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-headline font-extrabold text-deep-charcoal flex items-center gap-1.5">
                        <MessageSquare className="w-4 h-4 text-primary-indigo" />
                        <span>Komentar Pilihan ({comments.length})</span>
                      </span>
                      <button
                        type="button"
                        onClick={addComment}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] bg-primary-soft text-primary-indigo hover:bg-primary-indigo/15 text-xs font-headline font-bold transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tambah Komentar</span>
                      </button>
                    </div>

                    {comments.length === 0 ? (
                      <p className="text-xs text-muted-ink bg-light-gray/50 rounded-[12px] p-3 text-center">
                        Belum ada komentar pilihan.
                      </p>
                    ) : (
                      <div className="flex flex-col gap-2.5">
                        {comments.map((c, idx) => (
                          <div
                            key={idx}
                            className="rounded-[14px] border border-border-gray bg-light-gray/35 p-3.5 flex flex-col gap-2.5"
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={c.author}
                                onChange={(e) =>
                                  updateComment(idx, "author", e.target.value)
                                }
                                placeholder="Nama komentator (mis. nadia.rahma)"
                                className="flex-1 px-3 py-1.5 rounded-[10px] border border-border-gray bg-pure-white text-xs"
                              />
                              <input
                                type="text"
                                value={c.perspective || ""}
                                onChange={(e) =>
                                  updateComment(
                                    idx,
                                    "perspective",
                                    e.target.value
                                  )
                                }
                                placeholder="Perspektif (opsional)"
                                className="w-32 sm:w-36 px-3 py-1.5 rounded-[10px] border border-border-gray bg-pure-white text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => removeComment(idx)}
                                aria-label="Hapus komentar"
                                className="w-8 h-8 rounded-[10px] border border-border-gray bg-pure-white hover:bg-secondary-soft text-muted-ink hover:text-secondary-coral-dark flex items-center justify-center shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <textarea
                              rows={2}
                              value={c.text}
                              onChange={(e) =>
                                updateComment(idx, "text", e.target.value)
                              }
                              placeholder="Isi komentar pilihan..."
                              className="w-full px-3 py-2 rounded-[10px] border border-border-gray bg-pure-white text-xs leading-relaxed"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Challenge Questions */}
                  <div className="flex flex-col gap-3 pt-3 border-t border-border-gray">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-headline font-extrabold text-deep-charcoal">
                        Pertanyaan Pemantik ({questions.length})
                      </span>
                      <button
                        type="button"
                        onClick={addQuestion}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] bg-light-gray hover:bg-warm-cream text-deep-charcoal text-xs font-headline font-bold transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tambah Pertanyaan</span>
                      </button>
                    </div>

                    {questions.length > 0 && (
                      <div className="flex flex-col gap-2">
                        {questions.map((q, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={q}
                              onChange={(e) =>
                                updateQuestion(idx, e.target.value)
                              }
                              placeholder={`Pertanyaan ${idx + 1}...`}
                              className="flex-1 px-3 py-2 rounded-[10px] border border-border-gray bg-pure-white text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => removeQuestion(idx)}
                              aria-label="Hapus pertanyaan"
                              className="w-8 h-8 rounded-[10px] border border-border-gray bg-pure-white hover:bg-secondary-soft text-muted-ink hover:text-secondary-coral-dark flex items-center justify-center shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <AssessmentConfigEditor
                  config={assessmentConfig}
                  onChange={setAssessmentConfig}
                />
              )}

              {/* Bottom Save Strip */}
              <div className="pt-4 border-t border-border-gray flex items-center justify-end gap-2.5">
                <Link
                  href="/admin?section=contents"
                  className="px-4 py-2.5 rounded-[12px] border border-border-gray text-xs font-headline font-bold text-muted-ink hover:bg-light-gray"
                >
                  Kembali
                </Link>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[12px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs border-b-2 border-primary-indigo-dark transition-colors disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      <span>Simpan Semua Perubahan</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* RIGHT COLUMN: Live Discover Feed Preview */}
          <aside className="lg:col-span-5 lg:sticky lg:top-22 flex flex-col gap-4">
            <div className="rounded-[22px] border border-border-gray bg-pure-white p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-headline font-extrabold text-sm text-deep-charcoal">
                  <Eye className="w-4 h-4 text-primary-indigo" />
                  <span>Live Preview Discover Feed</span>
                </span>

                {parsedIg.valid && parsedIg.canonicalUrl && (
                  <a
                    href={parsedIg.canonicalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-primary-indigo hover:underline"
                  >
                    <span>Buka IG</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              <article className="rounded-[20px] border border-border-gray bg-pure-white overflow-hidden flex flex-col">
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full p-[2px] bg-primary-indigo shrink-0">
                      <div className="w-full h-full rounded-full bg-warm-cream border border-pure-white flex items-center justify-center font-headline font-extrabold text-xs text-primary-indigo">
                        {initials}
                      </div>
                    </div>
                    <span className="font-headline font-bold text-sm text-deep-charcoal truncate">
                      {handle}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-[10px] font-bold shrink-0">
                    {activeCategoryName}
                  </span>
                </div>

                {parsedIg.valid ? (
                  <InstagramEmbed
                    url={instagramUrl}
                    thumbnailUrl={thumbnailUrl}
                    title={title}
                    compact
                    eager
                  />
                ) : (
                  <div className="h-56 bg-light-gray flex items-center justify-center text-xs text-muted-ink px-4 text-center">
                    Masukkan URL Instagram yang valid untuk melihat preview media.
                  </div>
                )}

                <div className="px-4 pt-3 pb-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between text-deep-charcoal">
                    <div className="flex items-center gap-4">
                      <Heart className="w-[21px] h-[21px]" />
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="w-[21px] h-[21px]" />
                        {comments.length > 0 && (
                          <span className="font-mono text-xs font-semibold">
                            {comments.length}
                          </span>
                        )}
                      </span>
                      <Send className="w-[20px] h-[20px]" />
                    </div>
                    <Bookmark className="w-[20px] h-[20px]" />
                  </div>

                  <p className="text-sm text-deep-charcoal leading-snug pt-0.5">
                    <span className="font-headline font-bold mr-1.5">
                      {handle}
                    </span>
                    <span className="font-medium">{title || "Judul konten"}</span>
                  </p>

                  {comments.filter((c) => c.author.trim() && c.text.trim())
                    .length > 0 && (
                    <div className="mt-1 pt-2 border-t border-border-gray/80 flex flex-col gap-2">
                      {comments
                        .filter((c) => c.author.trim() && c.text.trim())
                        .map((c, idx) => (
                          <div key={idx} className="text-xs text-deep-charcoal/90">
                            <div className="flex items-center gap-1.5">
                              <strong className="font-headline">
                                {c.author.replace(/^@/, "")}
                              </strong>
                              {c.perspective && (
                                <span className="px-1.5 py-0.5 rounded-full bg-light-gray text-[10px] font-bold text-muted-ink">
                                  {c.perspective}
                                </span>
                              )}
                            </div>
                            <p className="text-muted-ink leading-relaxed mt-0.5">
                              {c.text}
                            </p>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </article>
            </div>
          </aside>
        </div>
      </main>

      {/* Delete Confirmation Modal */}
      {deleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-deep-charcoal/50"
          onClick={() => setDeleteOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[20px] bg-pure-white border border-border-gray p-5 flex flex-col gap-4 shadow-xl"
          >
            <div>
              <h3 className="font-headline font-extrabold text-base text-deep-charcoal">
                Hapus Konten Ini?
              </h3>
              <p className="text-xs text-muted-ink mt-1 leading-relaxed">
                Konten &ldquo;{item.title}&rdquo; akan dihapus permanen dari
                Discover Feed dan konfigurasi rubriknya.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                className="px-3.5 py-2 rounded-[10px] border border-border-gray text-xs font-semibold text-muted-ink"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-[10px] bg-secondary-coral hover:bg-secondary-coral-dark text-deep-charcoal font-headline font-bold text-xs disabled:opacity-60"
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
