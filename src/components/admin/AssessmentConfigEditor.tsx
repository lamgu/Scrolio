"use client";

import { AlertCircle, CheckCircle2, Plus, Trash2 } from "lucide-react";
import type {
  AssessmentQuestionConfig,
  ContentAssessmentConfig,
  RubricCriterionConfig,
} from "@/lib/assessment-config";
import type { LearningMapId } from "@/lib/progression";

interface AssessmentConfigEditorProps {
  config: ContentAssessmentConfig;
  onChange: (next: ContentAssessmentConfig) => void;
}

const RUBRIC_SECTIONS: { id: LearningMapId; label: string; badgeClass: string }[] =
  [
    {
      id: "understanding-problems",
      label: "Stage 1 — Understanding Problems (Tilo)",
      badgeClass: "bg-primary-soft text-primary-indigo",
    },
    {
      id: "analyzing-perspectives",
      label: "Stage 2 — Analyzing Perspectives (Bibi)",
      badgeClass: "bg-secondary-soft text-secondary-coral-dark",
    },
    {
      id: "speaking",
      label: "Stage 3 — Speaking (Jupi)",
      badgeClass: "bg-warning-soft text-deep-charcoal",
    },
  ];

export function AssessmentConfigEditor({
  config,
  onChange,
}: AssessmentConfigEditorProps) {
  function updateQuestion(
    idx: number,
    patch: Partial<AssessmentQuestionConfig>
  ) {
    const nextQuestions = config.questions.map((q, i) =>
      i === idx ? { ...q, ...patch } : q
    );
    onChange({ ...config, questions: nextQuestions });
  }

  function updateListField(
    qIdx: number,
    field: "keyPoints" | "alternativeAnswers",
    itemIdx: number,
    value: string
  ) {
    const target = config.questions[qIdx];
    const nextArr = target[field].map((item, i) =>
      i === itemIdx ? value : item
    );
    updateQuestion(qIdx, { [field]: nextArr });
  }

  function addListItem(
    qIdx: number,
    field: "keyPoints" | "alternativeAnswers"
  ) {
    const target = config.questions[qIdx];
    updateQuestion(qIdx, { [field]: [...target[field], ""] });
  }

  function removeListItem(
    qIdx: number,
    field: "keyPoints" | "alternativeAnswers",
    itemIdx: number
  ) {
    const target = config.questions[qIdx];
    updateQuestion(qIdx, {
      [field]: target[field].filter((_, i) => i !== itemIdx),
    });
  }

  function updateRubric(
    mapId: LearningMapId,
    rIdx: number,
    patch: Partial<RubricCriterionConfig>
  ) {
    const nextList = config.rubrics[mapId].map((r, i) =>
      i === rIdx ? { ...r, ...patch } : r
    );
    onChange({
      ...config,
      rubrics: { ...config.rubrics, [mapId]: nextList },
    });
  }

  function addRubricItem(mapId: LearningMapId) {
    const nextList = [
      ...config.rubrics[mapId],
      {
        id: `crit_${Date.now().toString(36)}`,
        name: "",
        criteria: "",
        weight: 10,
      },
    ];
    onChange({
      ...config,
      rubrics: { ...config.rubrics, [mapId]: nextList },
    });
  }

  function removeRubricItem(mapId: LearningMapId, rIdx: number) {
    if (config.rubrics[mapId].length <= 1) return;
    onChange({
      ...config,
      rubrics: {
        ...config.rubrics,
        [mapId]: config.rubrics[mapId].filter((_, i) => i !== rIdx),
      },
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Section 1: Questions, Expected Answers, Key Points & Alternatives */}
      <div className="flex flex-col gap-3.5">
        <h3 className="font-headline font-extrabold text-sm text-deep-charcoal">
          Pertanyaan &amp; Acuan Jawaban Admin
        </h3>

        {config.questions.map((q, qIdx) => (
          <div
            key={q.id}
            className="rounded-[16px] border border-border-gray bg-pure-white p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-primary-soft text-primary-indigo font-headline font-bold text-[11px]">
                Stage {q.stage} • {q.id.toUpperCase()}
              </span>
              <span className="text-[11px] font-mono text-muted-ink">
                {q.competency}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-headline font-bold text-deep-charcoal">
                Pertanyaan *
              </label>
              <input
                type="text"
                value={q.question}
                onChange={(e) =>
                  updateQuestion(qIdx, { question: e.target.value })
                }
                className="w-full px-3 py-2 rounded-[10px] border border-border-gray bg-light-gray/50 text-xs text-deep-charcoal focus:bg-pure-white focus:outline-none focus:border-primary-indigo"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-headline font-bold text-deep-charcoal">
                Instruksi Tambahan (Opsional)
              </label>
              <input
                type="text"
                value={q.instructions}
                onChange={(e) =>
                  updateQuestion(qIdx, { instructions: e.target.value })
                }
                placeholder="Arahan singkat untuk peserta..."
                className="w-full px-3 py-2 rounded-[10px] border border-border-gray bg-light-gray/50 text-xs text-deep-charcoal focus:bg-pure-white focus:outline-none focus:border-primary-indigo"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-headline font-bold text-deep-charcoal">
                Expected Answer (Acuan Makna)
              </label>
              <textarea
                rows={2}
                value={q.expectedAnswer}
                onChange={(e) =>
                  updateQuestion(qIdx, { expectedAnswer: e.target.value })
                }
                placeholder="Acuan jawaban ideal berdasarkan pemahaman konten..."
                className="w-full px-3 py-2 rounded-[10px] border border-border-gray bg-light-gray/50 text-xs text-deep-charcoal focus:bg-pure-white focus:outline-none focus:border-primary-indigo"
              />
            </div>

            {/* Key Points */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-headline font-bold text-deep-charcoal">
                  Key Points ({q.keyPoints.length})
                </span>
                <button
                  type="button"
                  onClick={() => addListItem(qIdx, "keyPoints")}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[8px] bg-warm-cream border border-border-gray text-[11px] font-bold text-primary-indigo hover:bg-primary-soft"
                >
                  <Plus className="w-3 h-3" />
                  Poin
                </button>
              </div>
              {q.keyPoints.map((kp, kIdx) => (
                <div key={kIdx} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={kp}
                    onChange={(e) =>
                      updateListField(qIdx, "keyPoints", kIdx, e.target.value)
                    }
                    placeholder={`Key point ${kIdx + 1}...`}
                    className="flex-1 px-2.5 py-1.5 rounded-[8px] border border-border-gray text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => removeListItem(qIdx, "keyPoints", kIdx)}
                    aria-label="Hapus key point"
                    className="w-7 h-7 rounded-[8px] text-muted-ink hover:text-secondary-coral-dark hover:bg-secondary-soft flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Alternative Acceptable Answers */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-headline font-bold text-deep-charcoal">
                  Alternative Acceptable Answers ({q.alternativeAnswers.length})
                </span>
                <button
                  type="button"
                  onClick={() => addListItem(qIdx, "alternativeAnswers")}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[8px] bg-warm-cream border border-border-gray text-[11px] font-bold text-primary-indigo hover:bg-primary-soft"
                >
                  <Plus className="w-3 h-3" />
                  Alternatif
                </button>
              </div>
              {q.alternativeAnswers.map((alt, aIdx) => (
                <div key={aIdx} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={alt}
                    onChange={(e) =>
                      updateListField(
                        qIdx,
                        "alternativeAnswers",
                        aIdx,
                        e.target.value
                      )
                    }
                    placeholder="Makna jawaban alternatif yang diterima..."
                    className="flex-1 px-2.5 py-1.5 rounded-[8px] border border-border-gray text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      removeListItem(qIdx, "alternativeAnswers", aIdx)
                    }
                    aria-label="Hapus alternatif"
                    className="w-7 h-7 rounded-[8px] text-muted-ink hover:text-secondary-coral-dark hover:bg-secondary-soft flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Section 2: Weighted Scoring Rubrics (MUST sum to 100% per competency) */}
      <div className="flex flex-col gap-3.5">
        <h3 className="font-headline font-extrabold text-sm text-deep-charcoal">
          Rubrik &amp; Bobot Penilaian (Total Wajib 100%)
        </h3>

        {RUBRIC_SECTIONS.map((sec) => {
          const items = config.rubrics[sec.id];
          const totalWeight = items.reduce(
            (acc, r) => acc + (Number(r.weight) || 0),
            0
          );
          const isValid = totalWeight === 100;

          return (
            <div
              key={sec.id}
              className="rounded-[16px] border border-border-gray bg-pure-white p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span
                  className={`px-2.5 py-1 rounded-full font-headline font-bold text-xs ${sec.badgeClass}`}
                >
                  {sec.label}
                </span>

                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-mono text-xs font-bold tabular-nums ${
                      isValid
                        ? "bg-tertiary-soft text-mint-dark"
                        : "bg-secondary-soft text-secondary-coral-dark"
                    }`}
                  >
                    {isValid ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5" />
                    )}
                    Total: {totalWeight}%
                  </span>

                  <button
                    type="button"
                    onClick={() => addRubricItem(sec.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] border border-border-gray bg-warm-cream text-[11px] font-bold text-primary-indigo hover:bg-primary-soft"
                  >
                    <Plus className="w-3 h-3" />
                    Komponen
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                {items.map((r, rIdx) => (
                  <div
                    key={r.id}
                    className="rounded-[12px] border border-border-gray bg-light-gray/40 p-2.5 flex flex-col gap-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={r.name}
                        onChange={(e) =>
                          updateRubric(sec.id, rIdx, { name: e.target.value })
                        }
                        placeholder="Nama komponen penilaian"
                        className="flex-1 px-2.5 py-1.5 rounded-[8px] border border-border-gray bg-pure-white text-xs font-semibold"
                      />
                      <div className="flex items-center gap-1 shrink-0">
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={r.weight}
                          onChange={(e) =>
                            updateRubric(sec.id, rIdx, {
                              weight: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          aria-label="Bobot persen"
                          className="w-16 px-2 py-1.5 rounded-[8px] border border-border-gray bg-pure-white font-mono text-xs text-center font-bold"
                        />
                        <span className="font-mono text-xs font-bold text-muted-ink">
                          %
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeRubricItem(sec.id, rIdx)}
                        disabled={items.length <= 1}
                        aria-label="Hapus komponen rubrik"
                        className="w-7 h-7 rounded-[8px] text-muted-ink hover:text-secondary-coral-dark hover:bg-secondary-soft flex items-center justify-center disabled:opacity-40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={r.criteria}
                      onChange={(e) =>
                        updateRubric(sec.id, rIdx, { criteria: e.target.value })
                      }
                      placeholder="Kriteria penilaian singkat..."
                      className="w-full px-2.5 py-1.5 rounded-[8px] border border-border-gray bg-pure-white text-xs text-muted-ink"
                    />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
