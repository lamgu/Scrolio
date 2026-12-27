"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  History,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Send,
  Sliders,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { JupiLoader } from "@/components/shared/JupiLoader";
import type { LearningMapId } from "@/lib/progression";
import {
  SCORING_CATEGORY_ORDER,
  getCategoryWeightTotal,
  type ScoringCategoryConfig,
  type ScoringConfigurationPayload,
  type ScoringConfigurationRecord,
  type ScoringCriterionItem,
} from "@/lib/scoring-config";

interface ScoringConfigModalProps {
  open: boolean;
  onClose: () => void;
  onPublished?: (versionNumber: number) => void;
  onDraftSaved?: () => void;
}

const CATEGORY_META: Record<
  LearningMapId,
  {
    shortLabel: string;
    mascot: string;
    tintBg: string;
    borderAccent: string;
    pillBg: string;
  }
> = {
  "understanding-problems": {
    shortLabel: "Understanding Problems",
    mascot: "/images/Tilo.svg",
    tintBg: "bg-warm-cream/80",
    borderAccent: "border-soft-yellow",
    pillBg: "bg-warning-soft text-deep-charcoal",
  },
  "analyzing-perspectives": {
    shortLabel: "Analyzing Perspectives",
    mascot: "/images/Bibi.svg",
    tintBg: "bg-secondary-soft/45",
    borderAccent: "border-secondary-coral/50",
    pillBg: "bg-secondary-soft text-secondary-coral-dark",
  },
  speaking: {
    shortLabel: "Speaking",
    mascot: "/images/Jupi.svg",
    tintBg: "bg-primary-soft/50",
    borderAccent: "border-primary-indigo/40",
    pillBg: "bg-primary-soft text-primary-indigo",
  },
};

function cloneConfig(
  cfg: ScoringConfigurationPayload
): ScoringConfigurationPayload {
  return JSON.parse(JSON.stringify(cfg)) as ScoringConfigurationPayload;
}

export function ScoringConfigModal({
  open,
  onClose,
  onPublished,
  onDraftSaved,
}: ScoringConfigModalProps) {
  const [loading, setLoading] = useState(false);
  const [savingAction, setSavingAction] = useState<"draft" | "publish" | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [published, setPublished] = useState<ScoringConfigurationRecord | null>(
    null
  );
  const [draftRecord, setDraftRecord] =
    useState<ScoringConfigurationRecord | null>(null);
  const [history, setHistory] = useState<ScoringConfigurationRecord[]>([]);
  const [supportsAcoustic, setSupportsAcoustic] = useState(false);

  const [editorConfig, setEditorConfig] =
    useState<ScoringConfigurationPayload | null>(null);
  const [notes, setNotes] = useState("");
  const [activeCategory, setActiveCategory] = useState<LearningMapId>(
    "understanding-problems"
  );
  const [mode, setMode] = useState<"edit" | "preview" | "history">("edit");
  const [expandedPreviewId, setExpandedPreviewId] = useState<string | null>(
    null
  );

  // Inputs for adding key points & acceptable alternatives
  const [newKeyPoint, setNewKeyPoint] = useState("");
  const [newAlternative, setNewAlternative] = useState("");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setNotice(null);
    setMode("edit");

    fetch("/api/admin/scoring-config", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Gagal memuat Scoring Configuration.");
        }
        return data as {
          published: ScoringConfigurationRecord;
          draft: ScoringConfigurationRecord | null;
          history: ScoringConfigurationRecord[];
          aiCapabilities?: { supportsAcousticArticulation?: boolean };
        };
      })
      .then((data) => {
        if (cancelled) return;
        setPublished(data.published);
        setDraftRecord(data.draft);
        setHistory(data.history || []);
        setSupportsAcoustic(
          Boolean(data.aiCapabilities?.supportsAcousticArticulation)
        );
        const source = data.draft || data.published;
        setEditorConfig(cloneConfig(source.config));
        setNotes(data.draft?.notes || "");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : "Gagal memuat Scoring Configuration."
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

  const weightSummary = useMemo(() => {
    if (!editorConfig) {
      return {
        allValid: false,
        byCategory: {
          "understanding-problems": 0,
          "analyzing-perspectives": 0,
          speaking: 0,
        } as Record<LearningMapId, number>,
      };
    }
    const byCategory = {
      "understanding-problems": getCategoryWeightTotal(
        editorConfig.categories["understanding-problems"]
      ),
      "analyzing-perspectives": getCategoryWeightTotal(
        editorConfig.categories["analyzing-perspectives"]
      ),
      speaking: getCategoryWeightTotal(editorConfig.categories.speaking),
    };
    const allValid = SCORING_CATEGORY_ORDER.every(
      (catId) => byCategory[catId] === 100
    );
    return { allValid, byCategory };
  }, [editorConfig]);

  if (!open) return null;

  const currentCat: ScoringCategoryConfig | null = editorConfig
    ? editorConfig.categories[activeCategory]
    : null;

  function updateCategory(
    catId: LearningMapId,
    updater: (cat: ScoringCategoryConfig) => ScoringCategoryConfig
  ) {
    setEditorConfig((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        categories: {
          ...prev.categories,
          [catId]: updater(prev.categories[catId]),
        },
      };
    });
  }

  function updateCriterion(
    catId: LearningMapId,
    criterionId: string,
    patch: Partial<ScoringCriterionItem>
  ) {
    updateCategory(catId, (cat) => ({
      ...cat,
      criteria: cat.criteria.map((c) =>
        c.id === criterionId ? { ...c, ...patch } : c
      ),
    }));
  }

  function addCriterion(catId: LearningMapId) {
    const newId = `crit_${Date.now().toString(36)}`;
    updateCategory(catId, (cat) => ({
      ...cat,
      criteria: [
        ...cat.criteria,
        {
          id: newId,
          name: "Kriteria Baru",
          description: "Jelaskan aspek kompetensi yang dinilai pada kriteria ini.",
          weight: 10,
          scaleMax: 100,
          indicators: [
            "Belum memenuhi aspek penilaian.",
            "Cukup memenuhi namun masih perlu pendalaman.",
            "Memenuhi kriteria dengan baik dan relevan.",
          ],
          goodExample: "",
          howAiEvaluates:
            "AI mengevaluasi makna, kelengkapan ide, dan keterkaitan dengan konteks konten.",
        },
      ],
    }));
  }

  function removeCriterion(catId: LearningMapId, criterionId: string) {
    updateCategory(catId, (cat) => {
      if (cat.criteria.length <= 1) return cat;
      return {
        ...cat,
        criteria: cat.criteria.filter((c) => c.id !== criterionId),
      };
    });
  }

  function updateIndicator(
    catId: LearningMapId,
    criterionId: string,
    idx: number,
    value: string
  ) {
    updateCategory(catId, (cat) => ({
      ...cat,
      criteria: cat.criteria.map((c) => {
        if (c.id !== criterionId) return c;
        const next = [...c.indicators];
        next[idx] = value;
        return { ...c, indicators: next };
      }),
    }));
  }

  function addIndicator(catId: LearningMapId, criterionId: string) {
    updateCategory(catId, (cat) => ({
      ...cat,
      criteria: cat.criteria.map((c) =>
        c.id === criterionId && c.indicators.length < 8
          ? { ...c, indicators: [...c.indicators, "Indikator level berikutnya..."] }
          : c
      ),
    }));
  }

  function removeIndicator(
    catId: LearningMapId,
    criterionId: string,
    idx: number
  ) {
    updateCategory(catId, (cat) => ({
      ...cat,
      criteria: cat.criteria.map((c) => {
        if (c.id !== criterionId || c.indicators.length <= 1) return c;
        return {
          ...c,
          indicators: c.indicators.filter((_, i) => i !== idx),
        };
      }),
    }));
  }

  function handleResetToPublished() {
    if (!published) return;
    setEditorConfig(cloneConfig(published.config));
    setNotes("");
    setNotice("Editor dikembalikan ke versi Published saat ini.");
    setError(null);
  }

  async function handleSubmit(action: "draft" | "publish") {
    if (!editorConfig || savingAction) return;
    setError(null);
    setNotice(null);

    if (action === "publish" && !weightSummary.allValid) {
      setError(
        "Tidak dapat mempublikasikan: pastikan total bobot untuk setiap kategori tepat 100%."
      );
      return;
    }

    setSavingAction(action);
    try {
      const res = await fetch("/api/admin/scoring-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          notes: notes.trim(),
          config: editorConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan Scoring Configuration.");
        return;
      }

      if (data.state) {
        setPublished(data.state.published);
        setDraftRecord(data.state.draft);
        setHistory(data.state.history || []);
      }

      if (action === "publish") {
        const ver = data.published?.versionNumber ?? published?.versionNumber ?? 1;
        setNotes("");
        setNotice(
          `Versi v${ver} berhasil dipublikasikan! AI Evaluation dan halaman How to Play kini menggunakan konfigurasi ini.`
        );
        onPublished?.(ver);
      } else {
        setNotice(
          "Draft tersimpan. Perubahan belum memengaruhi AI Evaluation maupun halaman How to Play pengguna."
        );
        onDraftSaved?.();
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSavingAction(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="scoring-config-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-deep-charcoal/55 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] rounded-[24px] bg-pure-white border border-border-gray shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-border-gray bg-pure-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-[14px] bg-primary-soft text-primary-indigo flex items-center justify-center shrink-0">
              <Sliders className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="scoring-config-title"
                  className="font-headline font-extrabold text-base sm:text-lg text-deep-charcoal"
                >
                  Scoring Configuration
                </h2>
                {published && (
                  <span className="px-2.5 py-0.5 rounded-full bg-tertiary-soft text-mint-dark text-[11px] font-mono font-bold">
                    Published v{published.versionNumber}
                  </span>
                )}
                {draftRecord && (
                  <span className="px-2.5 py-0.5 rounded-full bg-warning-soft text-deep-charcoal text-[11px] font-bold">
                    Draft Aktif
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-ink truncate">
                Satu sumber kebenaran untuk AI Evaluation &amp; halaman How to Play
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Mode Switcher */}
            <div className="inline-flex rounded-[12px] border border-border-gray bg-light-gray p-0.5">
              <button
                type="button"
                onClick={() => setMode("edit")}
                className={`px-3 py-1.5 rounded-[10px] text-xs font-headline font-bold transition-colors ${
                  mode === "edit"
                    ? "bg-pure-white text-deep-charcoal shadow-xs"
                    : "text-muted-ink hover:text-deep-charcoal"
                }`}
              >
                Editor
              </button>
              <button
                type="button"
                onClick={() => setMode("preview")}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-[10px] text-xs font-headline font-bold transition-colors ${
                  mode === "preview"
                    ? "bg-pure-white text-primary-indigo shadow-xs"
                    : "text-muted-ink hover:text-deep-charcoal"
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Preview
              </button>
              <button
                type="button"
                onClick={() => setMode("history")}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-[10px] text-xs font-headline font-bold transition-colors ${
                  mode === "history"
                    ? "bg-pure-white text-deep-charcoal shadow-xs"
                    : "text-muted-ink hover:text-deep-charcoal"
                }`}
              >
                <History className="w-3.5 h-3.5" />
                Riwayat ({history.length})
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Scoring Configuration"
              className="w-9 h-9 rounded-[12px] hover:bg-light-gray text-muted-ink hover:text-deep-charcoal flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-5 bg-light-gray/35">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center">
              <JupiLoader
                size="md"
                sublabel="Memuat konfigurasi penilaian..."
              />
            </div>
          ) : !editorConfig || !currentCat ? (
            <div className="py-12 text-center text-sm text-secondary-coral-dark">
              {error || "Konfigurasi tidak dapat dimuat."}
            </div>
          ) : (
            <>
              {/* Feedback Banners */}
              {error && (
                <div className="rounded-[14px] border border-secondary-coral/50 bg-secondary-soft px-4 py-3 text-xs font-semibold text-deep-charcoal flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-secondary-coral-dark shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              {notice && (
                <div className="rounded-[14px] border border-mint-accent bg-tertiary-soft px-4 py-3 text-xs font-semibold text-deep-charcoal flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-mint-dark shrink-0" />
                  <span>{notice}</span>
                </div>
              )}

              {/* Category Tabs + Live Weight Validation */}
              {mode !== "history" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {SCORING_CATEGORY_ORDER.map((catId) => {
                    const meta = CATEGORY_META[catId];
                    const total = weightSummary.byCategory[catId];
                    const isValid = total === 100;
                    const isSelected = activeCategory === catId;

                    return (
                      <button
                        key={catId}
                        type="button"
                        onClick={() => {
                          setActiveCategory(catId);
                          setExpandedPreviewId(null);
                        }}
                        className={`rounded-[16px] border p-3 text-left transition-all flex items-center justify-between gap-2.5 ${
                          isSelected
                            ? `bg-pure-white ${meta.borderAccent} ring-2 ring-primary-indigo/15 shadow-xs`
                            : "bg-pure-white/75 border-border-gray hover:bg-pure-white"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={meta.mascot}
                            alt={meta.shortLabel}
                            className="w-8 h-8 object-contain shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-headline font-bold text-xs text-deep-charcoal truncate">
                              {meta.shortLabel}
                            </p>
                            <p className="text-[11px] text-muted-ink">
                              {editorConfig.categories[catId].criteria.length}{" "}
                              kriteria
                            </p>
                          </div>
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-bold shrink-0 ${
                            isValid
                              ? "bg-tertiary-soft text-mint-dark"
                              : "bg-secondary-soft text-secondary-coral-dark"
                          }`}
                        >
                          {total}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* MODE 1: EDITOR */}
              {mode === "edit" && (
                <div className="flex flex-col gap-5">
                  {/* Category Summary + Weight Progress Bar */}
                  <div className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-headline font-extrabold text-sm text-deep-charcoal">
                          {currentCat.name}
                        </h3>
                        <p className="text-xs text-muted-ink">
                          Total bobot kriteria wajib tepat 100% sebelum dipublikasikan.
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`px-3 py-1 rounded-full font-mono text-xs font-bold ${
                            weightSummary.byCategory[activeCategory] === 100
                              ? "bg-tertiary-soft text-mint-dark"
                              : "bg-secondary-soft text-secondary-coral-dark"
                          }`}
                        >
                          Total Bobot: {weightSummary.byCategory[activeCategory]}
                          % / 100%
                        </span>
                        <button
                          type="button"
                          onClick={() => addCriterion(activeCategory)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[10px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white text-xs font-headline font-bold transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Tambah Kriteria
                        </button>
                      </div>
                    </div>

                    <div className="h-2 w-full rounded-full bg-light-gray overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          weightSummary.byCategory[activeCategory] === 100
                            ? "bg-mint-dark"
                            : weightSummary.byCategory[activeCategory] > 100
                            ? "bg-secondary-coral"
                            : "bg-soft-yellow"
                        }`}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(0, weightSummary.byCategory[activeCategory])
                          )}%`,
                        }}
                      />
                    </div>

                    {activeCategory === "speaking" && !supportsAcoustic && (
                      <p className="text-[11px] text-muted-ink bg-warm-cream border border-soft-yellow/60 rounded-[10px] px-3 py-2">
                        <strong>Catatan Provider AI:</strong> Provider saat ini mengevaluasi Speaking melalui transkrip Speech-to-Text. Kriteria <code className="font-mono">sp_articulation</code> otomatis dinormalisasi (tidak dikarang) hingga layanan analisis audio multimodal aktif.
                      </p>
                    )}

                    <div>
                      <label className="block text-[11px] font-bold text-muted-ink uppercase tracking-wide mb-1">
                        Ringkasan Kategori (ditampilkan di How to Play)
                      </label>
                      <input
                        type="text"
                        value={currentCat.summary}
                        onChange={(e) =>
                          updateCategory(activeCategory, (cat) => ({
                            ...cat,
                            summary: e.target.value,
                          }))
                        }
                        className="w-full rounded-[10px] border border-border-gray bg-pure-white px-3 py-2 text-xs text-deep-charcoal focus:outline-none focus:border-primary-indigo"
                      />
                    </div>
                  </div>

                  {/* Criteria List */}
                  <div className="flex flex-col gap-3">
                    {currentCat.criteria.map((criterion, cIdx) => (
                      <div
                        key={criterion.id}
                        className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex flex-col gap-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex-1 min-w-[200px] grid grid-cols-1 sm:grid-cols-12 gap-3">
                            <div className="sm:col-span-6">
                              <label className="block text-[11px] font-bold text-muted-ink mb-1">
                                Nama Kriteria #{cIdx + 1}
                              </label>
                              <input
                                type="text"
                                value={criterion.name}
                                onChange={(e) =>
                                  updateCriterion(activeCategory, criterion.id, {
                                    name: e.target.value,
                                  })
                                }
                                className="w-full rounded-[10px] border border-border-gray px-3 py-2 text-xs font-semibold text-deep-charcoal focus:outline-none focus:border-primary-indigo"
                              />
                            </div>

                            <div className="sm:col-span-3">
                              <label className="block text-[11px] font-bold text-muted-ink mb-1">
                                Bobot (%)
                              </label>
                              <input
                                type="number"
                                min={1}
                                max={100}
                                value={criterion.weight}
                                onChange={(e) =>
                                  updateCriterion(activeCategory, criterion.id, {
                                    weight: Math.max(
                                      0,
                                      Math.min(100, Number(e.target.value) || 0)
                                    ),
                                  })
                                }
                                className="w-full rounded-[10px] border border-border-gray px-3 py-2 text-xs font-mono font-bold text-deep-charcoal focus:outline-none focus:border-primary-indigo"
                              />
                            </div>

                            <div className="sm:col-span-3">
                              <label className="block text-[11px] font-bold text-muted-ink mb-1">
                                Skala Maks
                              </label>
                              <input
                                type="number"
                                min={10}
                                max={100}
                                value={criterion.scaleMax}
                                onChange={(e) =>
                                  updateCriterion(activeCategory, criterion.id, {
                                    scaleMax: Math.max(
                                      10,
                                      Math.min(100, Number(e.target.value) || 100)
                                    ),
                                  })
                                }
                                className="w-full rounded-[10px] border border-border-gray px-3 py-2 text-xs font-mono text-deep-charcoal focus:outline-none focus:border-primary-indigo"
                              />
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={currentCat.criteria.length <= 1}
                            onClick={() =>
                              removeCriterion(activeCategory, criterion.id)
                            }
                            title="Hapus kriteria"
                            className="mt-5 w-8 h-8 rounded-[10px] border border-border-gray hover:bg-secondary-soft text-muted-ink hover:text-secondary-coral-dark flex items-center justify-center transition-colors disabled:opacity-40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-muted-ink mb-1">
                              Deskripsi Apa yang Dinilai
                            </label>
                            <textarea
                              rows={2}
                              value={criterion.description}
                              onChange={(e) =>
                                updateCriterion(activeCategory, criterion.id, {
                                  description: e.target.value,
                                })
                              }
                              className="w-full rounded-[10px] border border-border-gray px-3 py-2 text-xs text-deep-charcoal focus:outline-none focus:border-primary-indigo"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-muted-ink mb-1">
                              Bagaimana AI Mengevaluasinya
                            </label>
                            <textarea
                              rows={2}
                              value={criterion.howAiEvaluates}
                              onChange={(e) =>
                                updateCriterion(activeCategory, criterion.id, {
                                  howAiEvaluates: e.target.value,
                                })
                              }
                              className="w-full rounded-[10px] border border-border-gray px-3 py-2 text-xs text-deep-charcoal focus:outline-none focus:border-primary-indigo"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-muted-ink mb-1">
                            Contoh Jawaban / Performa yang Baik
                          </label>
                          <input
                            type="text"
                            value={criterion.goodExample}
                            onChange={(e) =>
                              updateCriterion(activeCategory, criterion.id, {
                                goodExample: e.target.value,
                              })
                            }
                            className="w-full rounded-[10px] border border-border-gray px-3 py-2 text-xs text-deep-charcoal focus:outline-none focus:border-primary-indigo"
                          />
                        </div>

                        {/* Ordered Performance Indicators */}
                        <div className="rounded-[12px] bg-light-gray/60 border border-border-gray/80 p-3 flex flex-col gap-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-deep-charcoal">
                              Indikator Penilaian (Rendah → Tinggi)
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                addIndicator(activeCategory, criterion.id)
                              }
                              className="text-[11px] font-bold text-primary-indigo hover:underline"
                            >
                              + Tambah Indikator
                            </button>
                          </div>
                          {criterion.indicators.map((ind, indIdx) => (
                            <div
                              key={`${criterion.id}_ind_${indIdx}`}
                              className="flex items-center gap-2"
                            >
                              <span className="w-5 h-5 rounded-full bg-pure-white border border-border-gray text-[10px] font-mono font-bold text-muted-ink flex items-center justify-center shrink-0">
                                {indIdx + 1}
                              </span>
                              <input
                                type="text"
                                value={ind}
                                onChange={(e) =>
                                  updateIndicator(
                                    activeCategory,
                                    criterion.id,
                                    indIdx,
                                    e.target.value
                                  )
                                }
                                className="flex-1 rounded-[8px] border border-border-gray bg-pure-white px-2.5 py-1.5 text-xs text-deep-charcoal focus:outline-none focus:border-primary-indigo"
                              />
                              <button
                                type="button"
                                disabled={criterion.indicators.length <= 1}
                                onClick={() =>
                                  removeIndicator(
                                    activeCategory,
                                    criterion.id,
                                    indIdx
                                  )
                                }
                                className="text-muted-ink hover:text-secondary-coral-dark disabled:opacity-30"
                                aria-label="Hapus indikator"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* AI Reference Configuration */}
                  <div className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex flex-col gap-3.5">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-primary-indigo" />
                      <h3 className="font-headline font-extrabold text-sm text-deep-charcoal">
                        AI Reference Configuration — {currentCat.name}
                      </h3>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-muted-ink mb-1">
                        Expected Answer (Acuan Umum Kategori)
                      </label>
                      <textarea
                        rows={2}
                        value={currentCat.aiReference.expectedAnswer}
                        onChange={(e) =>
                          updateCategory(activeCategory, (cat) => ({
                            ...cat,
                            aiReference: {
                              ...cat.aiReference,
                              expectedAnswer: e.target.value,
                            },
                          }))
                        }
                        className="w-full rounded-[10px] border border-border-gray px-3 py-2 text-xs text-deep-charcoal focus:outline-none focus:border-primary-indigo"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-muted-ink mb-1">
                          Evaluation Instructions (Aturan AI)
                        </label>
                        <textarea
                          rows={2}
                          value={currentCat.aiReference.evaluationInstructions}
                          onChange={(e) =>
                            updateCategory(activeCategory, (cat) => ({
                              ...cat,
                              aiReference: {
                                ...cat.aiReference,
                                evaluationInstructions: e.target.value,
                              },
                            }))
                          }
                          className="w-full rounded-[10px] border border-border-gray px-3 py-2 text-xs text-deep-charcoal focus:outline-none focus:border-primary-indigo"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-muted-ink mb-1">
                          Scoring Guidelines (Panduan Rentang Skor)
                        </label>
                        <textarea
                          rows={2}
                          value={currentCat.aiReference.scoringGuidelines}
                          onChange={(e) =>
                            updateCategory(activeCategory, (cat) => ({
                              ...cat,
                              aiReference: {
                                ...cat.aiReference,
                                scoringGuidelines: e.target.value,
                              },
                            }))
                          }
                          className="w-full rounded-[10px] border border-border-gray px-3 py-2 text-xs text-deep-charcoal focus:outline-none focus:border-primary-indigo"
                        />
                      </div>
                    </div>

                    {/* Key Points */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="rounded-[12px] border border-border-gray p-3 flex flex-col gap-2">
                        <span className="text-[11px] font-bold text-deep-charcoal">
                          Key Points
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {currentCat.aiReference.keyPoints.map((kp, i) => (
                            <span
                              key={`kp_${i}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-soft text-primary-indigo text-[11px] font-medium"
                            >
                              <span>{kp}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateCategory(activeCategory, (cat) => ({
                                    ...cat,
                                    aiReference: {
                                      ...cat.aiReference,
                                      keyPoints:
                                        cat.aiReference.keyPoints.filter(
                                          (_, idx) => idx !== i
                                        ),
                                    },
                                  }))
                                }
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            placeholder="Tambah key point..."
                            value={newKeyPoint}
                            onChange={(e) => setNewKeyPoint(e.target.value)}
                            className="flex-1 rounded-[8px] border border-border-gray px-2.5 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const val = newKeyPoint.trim();
                              if (!val) return;
                              updateCategory(activeCategory, (cat) => ({
                                ...cat,
                                aiReference: {
                                  ...cat.aiReference,
                                  keyPoints: [
                                    ...cat.aiReference.keyPoints,
                                    val,
                                  ],
                                },
                              }));
                              setNewKeyPoint("");
                            }}
                            className="px-2.5 py-1.5 rounded-[8px] bg-primary-indigo text-pure-white text-xs font-bold"
                          >
                            Tambah
                          </button>
                        </div>
                      </div>

                      {/* Acceptable Alternatives */}
                      <div className="rounded-[12px] border border-border-gray p-3 flex flex-col gap-2">
                        <span className="text-[11px] font-bold text-deep-charcoal">
                          Acceptable Alternative Answers
                        </span>
                        <div className="flex flex-col gap-1.5">
                          {currentCat.aiReference.acceptableAlternatives.map(
                            (alt, i) => (
                              <div
                                key={`alt_${i}`}
                                className="flex items-start justify-between gap-2 rounded-[8px] bg-warm-cream px-2.5 py-1.5 text-[11px] text-deep-charcoal"
                              >
                                <span>{alt}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCategory(activeCategory, (cat) => ({
                                      ...cat,
                                      aiReference: {
                                        ...cat.aiReference,
                                        acceptableAlternatives:
                                          cat.aiReference.acceptableAlternatives.filter(
                                            (_, idx) => idx !== i
                                          ),
                                      },
                                    }))
                                  }
                                  className="text-muted-ink hover:text-secondary-coral-dark shrink-0"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            )
                          )}
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            placeholder="Tambah aturan jawaban alternatif..."
                            value={newAlternative}
                            onChange={(e) => setNewAlternative(e.target.value)}
                            className="flex-1 rounded-[8px] border border-border-gray px-2.5 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const val = newAlternative.trim();
                              if (!val) return;
                              updateCategory(activeCategory, (cat) => ({
                                ...cat,
                                aiReference: {
                                  ...cat.aiReference,
                                  acceptableAlternatives: [
                                    ...cat.aiReference.acceptableAlternatives,
                                    val,
                                  ],
                                },
                              }));
                              setNewAlternative("");
                            }}
                            className="px-2.5 py-1.5 rounded-[8px] bg-primary-indigo text-pure-white text-xs font-bold"
                          >
                            Tambah
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* MODE 2: PREVIEW (Exact How to Play User View) */}
              {mode === "preview" && (
                <div className="rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-3 border-b border-border-gray pb-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={CATEGORY_META[activeCategory].mascot}
                        alt={currentCat.name}
                        className="w-10 h-10 object-contain"
                      />
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-primary-indigo">
                          Preview Tampilan How to Play
                        </p>
                        <h3 className="font-headline font-extrabold text-base text-deep-charcoal">
                          {currentCat.name}
                        </h3>
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-tertiary-soft text-mint-dark font-mono text-xs font-bold">
                      Total Bobot {weightSummary.byCategory[activeCategory]}%
                    </span>
                  </div>

                  <p className="text-xs text-muted-ink">{currentCat.summary}</p>

                  <div className="flex flex-col gap-2.5">
                    {currentCat.criteria.map((c) => {
                      const isOpen = expandedPreviewId === c.id;
                      return (
                        <div
                          key={c.id}
                          className="rounded-[16px] border border-border-gray overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedPreviewId(isOpen ? null : c.id)
                            }
                            className="w-full px-4 py-3 flex items-center justify-between gap-3 bg-pure-white hover:bg-light-gray/50 text-left"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`px-2.5 py-0.5 rounded-full font-mono text-xs font-bold ${CATEGORY_META[activeCategory].pillBg}`}
                              >
                                {c.weight}%
                              </span>
                              <span className="font-headline font-bold text-sm text-deep-charcoal truncate">
                                {c.name}
                              </span>
                            </div>
                            {isOpen ? (
                              <ChevronUp className="w-4 h-4 text-muted-ink shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-muted-ink shrink-0" />
                            )}
                          </button>

                          {isOpen && (
                            <div className="px-4 pb-4 pt-2 border-t border-border-gray/70 bg-light-gray/30 flex flex-col gap-3 text-xs">
                              <p className="text-deep-charcoal leading-relaxed">
                                {c.description}
                              </p>
                              {c.goodExample && (
                                <div className="rounded-[12px] bg-warm-cream border border-soft-yellow/60 p-3">
                                  <p className="text-[11px] font-bold text-deep-charcoal mb-1">
                                    Contoh Jawaban Baik
                                  </p>
                                  <p className="text-deep-charcoal/90 italic">
                                    &ldquo;{c.goodExample}&rdquo;
                                  </p>
                                </div>
                              )}
                              {c.howAiEvaluates && (
                                <div className="rounded-[12px] bg-primary-soft/50 border border-primary-indigo/20 p-3">
                                  <p className="text-[11px] font-bold text-primary-indigo mb-1">
                                    Cara AI Menilai
                                  </p>
                                  <p className="text-deep-charcoal">
                                    {c.howAiEvaluates}
                                  </p>
                                </div>
                              )}
                              <div className="flex flex-col gap-1">
                                <p className="text-[11px] font-bold text-muted-ink">
                                  Indikator Penilaian:
                                </p>
                                {c.indicators.map((ind, i) => (
                                  <div
                                    key={i}
                                    className="flex items-start gap-2 text-deep-charcoal"
                                  >
                                    <span className="font-mono text-[11px] font-bold text-primary-indigo">
                                      {i + 1}.
                                    </span>
                                    <span>{ind}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* MODE 3: VERSION HISTORY */}
              {mode === "history" && (
                <div className="flex flex-col gap-3">
                  <p className="text-xs text-muted-ink">
                    Setiap publikasi membuat versi baru yang permanen. Hasil evaluasi Challenge terdahulu tetap merujuk pada versi konfigurasi saat Challenge tersebut dikerjakan.
                  </p>
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-[16px] border border-border-gray bg-pure-white p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-sm text-deep-charcoal">
                            Version v{item.versionNumber}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              item.status === "published"
                                ? "bg-tertiary-soft text-mint-dark"
                                : "bg-light-gray text-muted-ink"
                            }`}
                          >
                            {item.status === "published"
                              ? "Published (Aktif)"
                              : "Archived"}
                          </span>
                        </div>
                        <p className="text-xs text-muted-ink mt-1">
                          {item.notes || "Tanpa catatan versi."}
                        </p>
                        <p className="text-[11px] text-muted-ink mt-0.5">
                          Dipublikasikan:{" "}
                          {item.publishedAt
                            ? new Date(item.publishedAt).toLocaleString("id-ID")
                            : "-"}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setEditorConfig(cloneConfig(item.config));
                          setNotes(`Salinan dari versi v${item.versionNumber}`);
                          setMode("edit");
                          setNotice(
                            `Konfigurasi v${item.versionNumber} dimuat ke editor (belum dipublikasikan).`
                          );
                        }}
                        className="px-3 py-1.5 rounded-[10px] border border-border-gray hover:bg-warm-cream text-xs font-headline font-bold text-deep-charcoal transition-colors"
                      >
                        Muat ke Editor
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Sticky Footer Actions */}
        {!loading && editorConfig && (
          <div className="px-5 py-3.5 border-t border-border-gray bg-pure-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <input
                type="text"
                placeholder="Catatan versi (opsional, mis. Penyesuaian bobot Speaking)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="flex-1 min-w-0 rounded-[10px] border border-border-gray px-3 py-2 text-xs text-deep-charcoal focus:outline-none focus:border-primary-indigo"
              />
              {draftRecord && (
                <button
                  type="button"
                  onClick={handleResetToPublished}
                  title="Kembalikan ke versi Published"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-[10px] border border-border-gray hover:bg-light-gray text-xs font-semibold text-muted-ink shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Reset</span>
                </button>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                disabled={savingAction !== null}
                onClick={() => handleSubmit("draft")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] border border-border-gray bg-pure-white hover:bg-warm-cream text-xs font-headline font-bold text-deep-charcoal transition-colors disabled:opacity-50"
              >
                {savingAction === "draft" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5 text-primary-indigo" />
                )}
                <span>Save as Draft</span>
              </button>

              <button
                type="button"
                disabled={savingAction !== null || !weightSummary.allValid}
                onClick={() => handleSubmit("publish")}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[12px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs border-b-2 border-primary-indigo-dark transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {savingAction === "publish" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>Publish Changes</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
