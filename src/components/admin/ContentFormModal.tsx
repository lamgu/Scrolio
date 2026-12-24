"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Brain,
  Instagram,
  MessageSquare,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type {
  Category,
  ContentItem,
  ContentStatus,
  DifficultyLevel,
  SelectedComment,
} from "@/lib/types";
import { parseInstagramUrl } from "@/lib/instagram";
import { InstagramEmbed } from "@/components/shared/InstagramEmbed";
import {
  buildDefaultAssessmentConfig,
  contentAssessmentConfigSchema,
  type ContentAssessmentConfig,
} from "@/lib/assessment-config";
import { AssessmentConfigEditor } from "./AssessmentConfigEditor";

interface ContentFormModalProps {
  open: boolean;
  editingItem: ContentItem | null;
  nextSortOrder: number;
  categories: Category[];
  onClose: () => void;
  onSaved: (item: ContentItem, isEdit: boolean) => void;
}

export function ContentFormModal({
  open,
  editingItem,
  nextSortOrder,
  categories,
  onClose,
  onSaved,
}: ContentFormModalProps) {
  const [instagramUrl, setInstagramUrl] = useState("");
  const [title, setTitle] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [creatorName, setCreatorName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("Beginner");
  const [context, setContext] = useState("");
  const [xpReward, setXpReward] = useState<number>(100);
  const [sortOrder, setSortOrder] = useState<number>(1);
  const [status, setStatus] = useState<ContentStatus>("draft");
  const [comments, setComments] = useState<SelectedComment[]>([]);
  const [questions, setQuestions] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<"content" | "assessment">("content");
  const [assessmentConfig, setAssessmentConfig] =
    useState<ContentAssessmentConfig>(() => buildDefaultAssessmentConfig());
  const [loadingAssessment, setLoadingAssessment] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setActiveTab("content");
    if (editingItem) {
      setInstagramUrl(editingItem.instagram_url);
      setTitle(editingItem.title);
      setThumbnailUrl(editingItem.thumbnail_url || "");
      setCreatorName(editingItem.creator_name);
      setCategoryId(editingItem.category_id);
      setDifficulty(editingItem.difficulty);
      setContext(editingItem.context);
      setXpReward(editingItem.xp_reward);
      setSortOrder(editingItem.sort_order);
      setStatus(editingItem.status);
      setComments(editingItem.selected_comments || []);
      setQuestions(editingItem.challenge_questions || []);
      setAssessmentConfig(
        buildDefaultAssessmentConfig({
          title: editingItem.title,
          context: editingItem.context,
        })
      );
      setLoadingAssessment(true);
      fetch(`/api/admin/contents/${editingItem.id}/assessment`, {
        cache: "no-store",
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.config) {
            setAssessmentConfig(data.config);
          }
        })
        .catch(() => {})
        .finally(() => setLoadingAssessment(false));
    } else {
      setInstagramUrl("");
      setTitle("");
      setThumbnailUrl("");
      setCreatorName("");
      setCategoryId(categories[0]?.id || "");
      setDifficulty("Beginner");
      setContext("");
      setXpReward(100);
      setSortOrder(nextSortOrder);
      setStatus("draft");
      setComments([{ author: "", text: "", perspective: "" }]);
      setQuestions([]);
      setAssessmentConfig(buildDefaultAssessmentConfig());
    }
  }, [open, editingItem, categories, nextSortOrder]);

  if (!open) return null;

  const parsedIg = parseInstagramUrl(instagramUrl);
  const previewComments = comments.filter(
    (c) => c.author.trim().length > 0 && c.text.trim().length > 0
  );

  function addCommentRow() {
    setComments((prev) => [...prev, { author: "", text: "", perspective: "" }]);
  }

  function updateCommentRow(
    idx: number,
    field: keyof SelectedComment,
    value: string
  ) {
    setComments((prev) =>
      prev.map((c, i) => (i === idx ? { ...c, [field]: value } : c))
    );
  }

  function removeCommentRow(idx: number) {
    setComments((prev) => prev.filter((_, i) => i !== idx));
  }

  function addQuestionRow() {
    setQuestions((prev) => [...prev, ""]);
  }

  function updateQuestionRow(idx: number, value: string) {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? value : q)));
  }

  function removeQuestionRow(idx: number) {
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const cleanComments = comments
      .map((c) => ({
        author: c.author.trim(),
        text: c.text.trim(),
        perspective: c.perspective?.trim() || undefined,
      }))
      .filter((c) => c.author.length > 0 && c.text.length > 0);

    const cleanQuestions = questions
      .map((q) => q.trim())
      .filter((q) => q.length > 0);

    const payload = {
      instagram_url: instagramUrl.trim(),
      title: title.trim(),
      thumbnail_url: thumbnailUrl.trim(),
      creator_name: creatorName.trim(),
      category_id: categoryId,
      difficulty,
      context: context.trim(),
      xp_reward: Number(xpReward) || 100,
      sort_order: Math.max(1, Number(sortOrder) || nextSortOrder),
      status,
      selected_comments: cleanComments,
      challenge_questions: cleanQuestions,
    };

    const cleanAssessment: ContentAssessmentConfig = {
      questions: assessmentConfig.questions.map((q) => ({
        ...q,
        question: q.question.trim(),
        instructions: q.instructions.trim(),
        expectedAnswer: q.expectedAnswer.trim(),
        keyPoints: q.keyPoints.map((s) => s.trim()).filter(Boolean),
        alternativeAnswers: q.alternativeAnswers
          .map((s) => s.trim())
          .filter(Boolean),
      })),
      rubrics: assessmentConfig.rubrics,
    };

    const parsedAssessment =
      contentAssessmentConfigSchema.safeParse(cleanAssessment);
    if (!parsedAssessment.success) {
      setActiveTab("assessment");
      setError(
        parsedAssessment.error.issues[0]?.message ||
          "Pastikan seluruh rubrik penilaian AI memiliki total bobot tepat 100%."
      );
      setSubmitting(false);
      return;
    }

    try {
      const endpoint = editingItem
        ? `/api/admin/contents/${editingItem.id}`
        : "/api/admin/contents";
      const method = editingItem ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan konten.");
        return;
      }

      const savedItem = data.item as ContentItem;
      // Persist Admin-Defined AI Assessment Config (questions, expected answers, key points, 100% rubrics)
      const assessRes = await fetch(
        `/api/admin/contents/${savedItem.id}/assessment`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ config: parsedAssessment.data }),
        }
      );

      if (!assessRes.ok) {
        const assessErr = await assessRes.json().catch(() => ({}));
        setActiveTab("assessment");
        setError(
          assessErr?.error ||
            "Konten tersimpan, tetapi konfigurasi penilaian AI gagal disimpan."
        );
        return;
      }

      onSaved(savedItem, Boolean(editingItem));
    } catch {
      setError("Terjadi kesalahan koneksi saat menyimpan konten.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="content-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-deep-charcoal/50"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[92vh] overflow-hidden rounded-[24px] bg-pure-white border border-border-gray shadow-xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header + Clean 2-Tab Switcher */}
        <div className="px-6 py-4 border-b border-border-gray flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="content-form-title"
              className="font-headline font-extrabold text-lg text-deep-charcoal"
            >
              {editingItem ? "Edit Konten Discover" : "Tambah Konten Baru"}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex p-1 rounded-[12px] bg-light-gray border border-border-gray">
              <button
                type="button"
                onClick={() => setActiveTab("content")}
                className={`px-3 py-1.5 rounded-[9px] font-headline font-bold text-xs transition-colors ${
                  activeTab === "content"
                    ? "bg-pure-white text-deep-charcoal shadow-xs"
                    : "text-muted-ink hover:text-deep-charcoal"
                }`}
              >
                Detail Konten
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("assessment")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] font-headline font-bold text-xs transition-colors ${
                  activeTab === "assessment"
                    ? "bg-primary-indigo text-pure-white shadow-xs"
                    : "text-muted-ink hover:text-deep-charcoal"
                }`}
              >
                <Brain className="w-3.5 h-3.5" />
                <span>Penilaian AI</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup form"
              className="w-9 h-9 rounded-full bg-light-gray hover:bg-primary-soft text-muted-ink hover:text-deep-charcoal flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Two-Column Content */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto grid lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border-gray"
        >
          {/* Left: Form Inputs or Admin Assessment Configurator */}
          <div className="lg:col-span-7 p-6 flex flex-col gap-4">
            {error && (
              <div className="rounded-[12px] border border-secondary-coral/40 bg-secondary-soft px-3.5 py-2.5 flex items-start gap-2 text-xs text-deep-charcoal">
                <AlertCircle className="w-4 h-4 text-secondary-coral-dark shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {activeTab === "assessment" ? (
              loadingAssessment ? (
                <div className="py-12 text-center text-xs text-muted-ink">
                  Memuat konfigurasi penilaian AI...
                </div>
              ) : (
                <AssessmentConfigEditor
                  config={assessmentConfig}
                  onChange={setAssessmentConfig}
                />
              )
            ) : (
              <>

            {/* Instagram Post URL */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="ig-url"
                className="font-headline font-bold text-xs text-deep-charcoal"
              >
                Instagram Post URL *
              </label>
              <input
                id="ig-url"
                type="url"
                required
                value={instagramUrl}
                onChange={(e) => setInstagramUrl(e.target.value)}
                placeholder="https://www.instagram.com/p/SHORTCODE/ atau /reel/..."
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-border-gray bg-light-gray/50 text-sm text-deep-charcoal focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-primary-indigo/25 focus:border-primary-indigo"
              />
              <p className="text-[11px] text-subtle-ink">
                Menggunakan embed resmi Instagram tanpa scraping.
              </p>
            </div>

            {/* Content Title */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="content-title"
                className="font-headline font-bold text-xs text-deep-charcoal"
              >
                Content Title *
              </label>
              <input
                id="content-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Framing Visual vs. Fakta di Balik Video Viral"
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-border-gray bg-light-gray/50 text-sm text-deep-charcoal focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-primary-indigo/25 focus:border-primary-indigo"
              />
            </div>

            {/* Creator & Thumbnail */}
            <div className="grid sm:grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="creator-name"
                  className="font-headline font-bold text-xs text-deep-charcoal"
                >
                  Creator / Source Name *
                </label>
                <input
                  id="creator-name"
                  type="text"
                  required
                  value={creatorName}
                  onChange={(e) => setCreatorName(e.target.value)}
                  placeholder="@nama.creator"
                  className="w-full px-3.5 py-2.5 rounded-[12px] border border-border-gray bg-light-gray/50 text-sm text-deep-charcoal focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-primary-indigo/25 focus:border-primary-indigo"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="thumbnail-url"
                  className="font-headline font-bold text-xs text-deep-charcoal"
                >
                  Thumbnail Preview URL (Opsional — Mempercepat Feed)
                </label>
                <input
                  id="thumbnail-url"
                  type="text"
                  value={thumbnailUrl}
                  onChange={(e) => setThumbnailUrl(e.target.value)}
                  placeholder="https://... atau /images/..."
                  className="w-full px-3.5 py-2.5 rounded-[12px] border border-border-gray bg-light-gray/50 text-sm text-deep-charcoal focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-primary-indigo/25 focus:border-primary-indigo"
                />
              </div>
            </div>

            {/* Category, Difficulty, Status, Sort Order */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="category-id"
                  className="font-headline font-bold text-xs text-deep-charcoal"
                >
                  Category *
                </label>
                <select
                  id="category-id"
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-2.5 py-2.5 rounded-[12px] border border-border-gray bg-light-gray/50 text-xs text-deep-charcoal focus:bg-pure-white focus:outline-none focus:border-primary-indigo"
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
                  htmlFor="difficulty"
                  className="font-headline font-bold text-xs text-deep-charcoal"
                >
                  Difficulty *
                </label>
                <select
                  id="difficulty"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                  className="w-full px-2.5 py-2.5 rounded-[12px] border border-border-gray bg-light-gray/50 text-xs text-deep-charcoal focus:bg-pure-white focus:outline-none focus:border-primary-indigo"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="sort-order"
                  className="font-headline font-bold text-xs text-deep-charcoal"
                >
                  Urutan Feed *
                </label>
                <input
                  id="sort-order"
                  type="number"
                  min={1}
                  max={9999}
                  required
                  value={sortOrder}
                  onChange={(e) => setSortOrder(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-[12px] border border-border-gray bg-light-gray/50 font-mono text-xs text-deep-charcoal focus:bg-pure-white focus:outline-none focus:border-primary-indigo"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="pub-status"
                  className="font-headline font-bold text-xs text-deep-charcoal"
                >
                  Status *
                </label>
                <select
                  id="pub-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ContentStatus)}
                  className="w-full px-2.5 py-2.5 rounded-[12px] border border-border-gray bg-light-gray/50 text-xs text-deep-charcoal focus:bg-pure-white focus:outline-none focus:border-primary-indigo"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
              </div>
            </div>

            {/* Short Context / Description */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="short-context"
                  className="font-headline font-bold text-xs text-deep-charcoal"
                >
                  Short Context / Description *
                </label>
                <div className="flex items-center gap-1.5">
                  <label htmlFor="xp-reward" className="text-[11px] text-muted-ink">
                    XP Reward:
                  </label>
                  <input
                    id="xp-reward"
                    type="number"
                    min={10}
                    max={500}
                    step={10}
                    value={xpReward}
                    onChange={(e) => setXpReward(Number(e.target.value))}
                    className="w-16 px-2 py-0.5 rounded-[8px] border border-border-gray text-xs font-mono text-deep-charcoal"
                  />
                </div>
              </div>
              <textarea
                id="short-context"
                required
                rows={3}
                value={context}
                onChange={(e) => setContext(e.target.value)}
                placeholder="Ringkasan konteks isu agar pengguna memahami latar belakang postingan..."
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-border-gray bg-light-gray/50 text-sm text-deep-charcoal focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-primary-indigo/25 focus:border-primary-indigo"
              />
            </div>

            {/* Admin-Curated Comments */}
            <div className="rounded-[14px] border border-primary-indigo/25 bg-warm-cream/75 p-3.5 flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-primary-indigo" />
                  <span className="font-headline font-bold text-xs text-deep-charcoal">
                    Komentar Pilihan Admin (Tampil di Discover Feed)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={addCommentRow}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-pure-white border border-border-gray text-[11px] font-semibold text-primary-indigo hover:bg-primary-soft transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>Tambah Komentar</span>
                </button>
              </div>

              {comments.length === 0 ? (
                <p className="text-[11px] text-muted-ink">
                  Belum ada komentar pilihan. Hanya komentar yang kamu masukkan di sini
                  yang akan ditampilkan kepada pengguna.
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {comments.map((comment, idx) => (
                    <div
                      key={idx}
                      className="rounded-[10px] bg-pure-white border border-border-gray p-2.5 flex flex-col gap-2"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={comment.author}
                          onChange={(e) =>
                            updateCommentRow(idx, "author", e.target.value)
                          }
                          placeholder="Username komentator (cth: nadia.r)"
                          className="flex-1 px-2.5 py-1.5 rounded-[8px] border border-border-gray text-xs"
                        />
                        <input
                          type="text"
                          value={comment.perspective || ""}
                          onChange={(e) =>
                            updateCommentRow(idx, "perspective", e.target.value)
                          }
                          placeholder="Perspektif (Pro / Kontra / Kritis)"
                          className="flex-1 px-2.5 py-1.5 rounded-[8px] border border-border-gray text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => removeCommentRow(idx)}
                          aria-label="Hapus komentar"
                          className="w-7 h-7 rounded-[8px] text-muted-ink hover:text-secondary-coral-dark hover:bg-secondary-soft flex items-center justify-center shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={comment.text}
                        onChange={(e) =>
                          updateCommentRow(idx, "text", e.target.value)
                        }
                        placeholder="Salin atau tulis komentar pilihan yang ingin dianalisis pengguna..."
                        className="w-full px-2.5 py-1.5 rounded-[8px] border border-border-gray text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Challenge Questions (Optional) */}
            <div className="rounded-[14px] border border-border-gray bg-light-gray/50 p-3.5 flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="font-headline font-bold text-xs text-deep-charcoal">
                  Challenge Questions (Opsional — Persiapan Tahap 2)
                </span>
                <button
                  type="button"
                  onClick={addQuestionRow}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-pure-white border border-border-gray text-[11px] font-semibold text-primary-indigo hover:bg-primary-soft transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>Tambah Pertanyaan</span>
                </button>
              </div>

              {questions.length === 0 ? (
                <p className="text-[11px] text-muted-ink">
                  Opsional. Contoh: &ldquo;Apa inti masalah dalam postingan ini?&rdquo;
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {questions.map((q, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={q}
                        onChange={(e) => updateQuestionRow(idx, e.target.value)}
                        placeholder={`Pertanyaan ${idx + 1}...`}
                        className="flex-1 px-2.5 py-1.5 rounded-[8px] border border-border-gray bg-pure-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => removeQuestionRow(idx)}
                        aria-label="Hapus pertanyaan"
                        className="w-7 h-7 rounded-[8px] text-muted-ink hover:text-secondary-coral-dark hover:bg-secondary-soft flex items-center justify-center shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
              </>
            )}

            {/* Form Footer Buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-[12px] border border-border-gray text-sm font-semibold text-muted-ink hover:text-deep-charcoal hover:bg-light-gray transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-[12px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-sm border-b-2 border-primary-indigo-dark transition-colors disabled:opacity-60"
              >
                {submitting
                  ? "Menyimpan..."
                  : editingItem
                  ? "Simpan Perubahan"
                  : status === "published"
                  ? "Simpan & Publish"
                  : "Simpan sebagai Draft"}
              </button>
            </div>
          </div>

          {/* Right: Live Instagram Embed & Curated Comments Preview */}
          <div className="lg:col-span-5 p-6 bg-light-gray/40 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline font-bold text-sm text-deep-charcoal">
                Live Preview (#{sortOrder || 1})
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  status === "published"
                    ? "bg-mint-accent text-deep-charcoal"
                    : "bg-warning-soft text-deep-charcoal"
                }`}
              >
                {status === "published" ? "Published" : "Draft"}
              </span>
            </div>

            {parsedIg.valid ? (
              <InstagramEmbed
                url={instagramUrl}
                thumbnailUrl={thumbnailUrl}
                title={title || "Preview Konten"}
                compact
                eager
              />
            ) : (
              <div className="rounded-[18px] border border-dashed border-border-gray bg-pure-white p-8 text-center flex flex-col items-center gap-2.5">
                <span className="w-11 h-11 rounded-full bg-primary-soft text-primary-indigo flex items-center justify-center">
                  <Instagram className="w-5 h-5" />
                </span>
                <p className="font-headline font-bold text-sm text-deep-charcoal">
                  Tempel URL Instagram di sebelah kiri
                </p>
                <p className="text-xs text-muted-ink max-w-xs leading-relaxed">
                  Preview embed resmi Instagram akan muncul otomatis ketika URL
                  postingan atau reel valid.
                </p>
              </div>
            )}

            {/* Preview of Admin-Selected Comments */}
            <div className="rounded-[14px] border border-border-gray bg-warm-cream/80 p-3.5 flex flex-col gap-2">
              <span className="font-headline font-bold text-xs text-deep-charcoal">
                Preview Komentar Pilihan Admin ({previewComments.length})
              </span>
              {previewComments.length === 0 ? (
                <p className="text-[11px] text-muted-ink">
                  Tambahkan komentar pilihan di sebelah kiri untuk melihat tampilannya di
                  kartu feed pengguna.
                </p>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {previewComments.map((c, i) => (
                    <div
                      key={i}
                      className="rounded-[10px] bg-pure-white border border-border-gray px-2.5 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="font-headline font-bold text-deep-charcoal">
                          @{c.author.replace(/^@/, "")}
                        </span>
                        {c.perspective && (
                          <span className="px-2 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-[10px] font-bold">
                            {c.perspective}
                          </span>
                        )}
                      </div>
                      <p className="text-muted-ink">&ldquo;{c.text}&rdquo;</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
