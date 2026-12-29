"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Edit3,
  Loader2,
  PauseCircle,
  Plus,
  Save,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { JupiLoader } from "@/components/shared/JupiLoader";
import { XpIcon } from "@/components/shared/XpIcon";
import { QuestIcon } from "@/components/shared/QuestIcon";
import {
  DEFAULT_DAILY_QUEST_TIMEZONE,
  SUPPORTED_QUEST_TIMEZONES,
  type DailyPeriodComputation,
  type DailyQuestSettings,
  type DailyQuestTemplate,
  type QuestAccentColor,
  type QuestActivityType,
  type QuestTemplateStatus,
} from "@/lib/daily-quests";

interface DailyQuestConfigModalProps {
  open: boolean;
  onClose: () => void;
  onChanged?: (message: string) => void;
}

interface QuestFormState {
  id: string | null;
  title: string;
  description: string;
  activityType: QuestActivityType;
  targetCount: number;
  rewardXpPerMap: number;
  accent: QuestAccentColor;
  startDate: string;
  endDate: string;
}

const EMPTY_FORM: QuestFormState = {
  id: null,
  title: "",
  description: "",
  activityType: "complete_challenges",
  targetCount: 2,
  rewardXpPerMap: 30,
  accent: "indigo",
  startDate: "",
  endDate: "",
};

const ACCENT_OPTIONS: { id: QuestAccentColor; label: string; dot: string }[] = [
  { id: "indigo", label: "Indigo", dot: "bg-primary-indigo" },
  { id: "coral", label: "Coral", dot: "bg-secondary-coral" },
  { id: "yellow", label: "Yellow", dot: "bg-soft-yellow" },
  { id: "mint", label: "Mint", dot: "bg-mint-accent" },
];

export function DailyQuestConfigModal({
  open,
  onClose,
  onChanged,
}: DailyQuestConfigModalProps) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingTz, setSavingTz] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [templates, setTemplates] = useState<DailyQuestTemplate[]>([]);
  const [settings, setSettings] = useState<DailyQuestSettings>({
    timezone: DEFAULT_DAILY_QUEST_TIMEZONE,
    updatedAt: "",
  });
  const [period, setPeriod] = useState<DailyPeriodComputation | null>(null);
  const [timezoneInput, setTimezoneInput] = useState(
    DEFAULT_DAILY_QUEST_TIMEZONE
  );

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<QuestFormState>(EMPTY_FORM);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setNotice(null);
    setFormOpen(false);

    fetch("/api/admin/daily-quests", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Gagal memuat konfigurasi Daily Quest.");
        }
        return data as {
          templates: DailyQuestTemplate[];
          settings: DailyQuestSettings;
          period: DailyPeriodComputation;
        };
      })
      .then((data) => {
        if (cancelled) return;
        setTemplates(data.templates || []);
        setSettings(data.settings);
        setTimezoneInput(data.settings.timezone);
        setPeriod(data.period);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : "Gagal memuat konfigurasi Daily Quest."
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  function openCreateForm() {
    setForm({ ...EMPTY_FORM });
    setFormOpen(true);
    setError(null);
    setNotice(null);
  }

  function openEditForm(item: DailyQuestTemplate) {
    setForm({
      id: item.id,
      title: item.title,
      description: item.description,
      activityType: item.activityType,
      targetCount: item.targetCount,
      rewardXpPerMap: item.rewardXpPerMap,
      accent: item.accent,
      startDate: item.startDate || "",
      endDate: item.endDate || "",
    });
    setFormOpen(true);
    setError(null);
    setNotice(null);
  }

  async function handleSaveQuest(targetStatus: QuestTemplateStatus) {
    if (saving) return;
    setError(null);
    setNotice(null);

    if (form.title.trim().length < 3) {
      setError("Nama quest minimal 3 karakter.");
      return;
    }
    if (form.description.trim().length < 3) {
      setError("Deskripsi singkat minimal 3 karakter.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        activityType: form.activityType,
        targetCount: Number(form.targetCount) || 1,
        rewardXpPerMap: Number(form.rewardXpPerMap) || 30,
        accent: form.accent,
        status: targetStatus,
        startDate: form.startDate.trim() || null,
        endDate: form.endDate.trim() || null,
      };

      const url = form.id
        ? `/api/admin/daily-quests/${form.id}`
        : "/api/admin/daily-quests";
      const method = form.id ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan Daily Quest.");
        return;
      }

      setTemplates(data.templates || []);
      setFormOpen(false);
      setForm(EMPTY_FORM);
      const statusLabel =
        targetStatus === "published"
          ? "dipublikasikan"
          : targetStatus === "disabled"
          ? "dinonaktifkan"
          : "disimpan sebagai Draft";
      const msg = `Daily Quest "${payload.title}" berhasil ${statusLabel}.`;
      setNotice(msg);
      onChanged?.(msg);
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStatus(
    item: DailyQuestTemplate,
    nextStatus: QuestTemplateStatus
  ) {
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/daily-quests/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal mengubah status quest.");
        return;
      }
      setTemplates(data.templates || []);
      const msg = `Status "${item.title}" diubah menjadi ${nextStatus}.`;
      setNotice(msg);
      onChanged?.(msg);
    } catch {
      setError("Gagal terhubung ke server.");
    }
  }

  async function handleDelete(item: DailyQuestTemplate) {
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/daily-quests/${item.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menghapus quest.");
        return;
      }
      setTemplates(data.templates || []);
      const msg = `Daily Quest "${item.title}" berhasil dihapus.`;
      setNotice(msg);
      onChanged?.(msg);
    } catch {
      setError("Gagal terhubung ke server.");
    }
  }

  async function handleMoveOrder(idx: number, dir: -1 | 1) {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= templates.length) return;
    const next = [...templates];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    setTemplates(next);

    try {
      const res = await fetch("/api/admin/daily-quests", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: next.map((q) => q.id) }),
      });
      const data = await res.json();
      if (res.ok && data.templates) {
        setTemplates(data.templates);
        setNotice("Urutan tampilan Daily Quest diperbarui.");
      }
    } catch {
      setError("Gagal menyimpan urutan Daily Quest.");
    }
  }

  async function handleSaveTimezone() {
    if (savingTz) return;
    setSavingTz(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/daily-quests", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timezone: timezoneInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan zona waktu.");
        return;
      }
      setSettings(data.settings);
      setPeriod(data.period);
      const msg = `Zona waktu reset 24 jam diatur ke ${data.settings.timezone}.`;
      setNotice(msg);
      onChanged?.(msg);
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSavingTz(false);
    }
  }

  const totalPreviewXp = (Number(form.rewardXpPerMap) || 0) * 3;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dq-config-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-deep-charcoal/55 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] rounded-[24px] bg-pure-white border border-border-gray shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-border-gray flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-[14px] bg-primary-soft flex items-center justify-center shrink-0">
              <QuestIcon className="w-6 h-6" />
            </span>
            <div>
              <h2
                id="dq-config-title"
                className="font-headline font-extrabold text-base sm:text-lg text-deep-charcoal"
              >
                Daily Quest Configuration
              </h2>
              <p className="text-xs text-muted-ink">
                XP for All (3 Learning Maps sekaligus) · Reset otomatis pukul 00.00 {settings.timezone}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!formOpen && (
              <button
                type="button"
                onClick={openCreateForm}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs border-b-2 border-primary-indigo-dark transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Buat Quest</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup konfigurasi Daily Quest"
              className="w-9 h-9 rounded-[12px] hover:bg-light-gray text-muted-ink hover:text-deep-charcoal flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-5 bg-light-gray/35">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center">
              <JupiLoader
                size="md"
                sublabel="Memuat konfigurasi Daily Quest..."
              />
            </div>
          ) : (
            <>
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

              {/* Global 24h Schedule & Timezone Bar */}
              <div className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-primary-indigo mt-0.5 shrink-0" />
                  <div>
                    <p className="font-headline font-bold text-xs text-deep-charcoal">
                      Jadwal Reset Harian (24 Jam · Waktu Server)
                    </p>
                    <p className="text-[11px] text-muted-ink mt-0.5">
                      Periode aktif:{" "}
                      <strong className="font-mono text-deep-charcoal">
                        {period?.periodKey || "-"}
                      </strong>{" "}
                      · Edit quest tidak mengubah progres user yang sedang berjalan hari ini.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={timezoneInput}
                    onChange={(e) => setTimezoneInput(e.target.value)}
                    className="rounded-[10px] border border-border-gray bg-pure-white px-2.5 py-1.5 text-xs font-semibold text-deep-charcoal focus:outline-none focus:border-primary-indigo"
                  >
                    {SUPPORTED_QUEST_TIMEZONES.map((tz) => (
                      <option key={tz.id} value={tz.id}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={savingTz || timezoneInput === settings.timezone}
                    onClick={() => void handleSaveTimezone()}
                    className="px-3 py-1.5 rounded-[10px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white text-xs font-headline font-bold disabled:opacity-45"
                  >
                    {savingTz ? "..." : "Simpan"}
                  </button>
                </div>
              </div>

              {/* Create / Edit Form */}
              {formOpen && (
                <div className="rounded-[20px] border-2 border-primary-indigo/30 bg-pure-white p-5 flex flex-col gap-4 shadow-xs">
                  <div className="flex items-center justify-between">
                    <h3 className="font-headline font-extrabold text-sm text-deep-charcoal">
                      {form.id ? "Edit Daily Quest" : "Buat Daily Quest Baru"}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setFormOpen(false)}
                      className="text-xs font-semibold text-muted-ink hover:text-deep-charcoal"
                    >
                      Batal
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-muted-ink mb-1">
                        Nama Quest
                      </label>
                      <input
                        type="text"
                        placeholder="contoh: Complete 2 Feeds"
                        value={form.title}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, title: e.target.value }))
                        }
                        className="w-full rounded-[10px] border border-border-gray px-3 py-2 text-xs font-semibold text-deep-charcoal focus:outline-none focus:border-primary-indigo"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-muted-ink mb-1">
                        Jenis Aktivitas
                      </label>
                      <select
                        value={form.activityType}
                        onChange={(e) => {
                          const nextType = e.target.value as QuestActivityType;
                          setForm((f) => ({
                            ...f,
                            activityType: nextType,
                            targetCount:
                              nextType === "earn_random_map_xp"
                                ? Math.max(40, f.targetCount < 30 ? 70 : f.targetCount)
                                : Math.min(20, f.targetCount > 20 ? 2 : f.targetCount),
                          }));
                        }}
                        className="w-full rounded-[10px] border border-border-gray px-3 py-2 text-xs font-semibold text-deep-charcoal focus:outline-none focus:border-primary-indigo"
                      >
                        <option value="complete_challenges">
                          Complete Feeds / Challenges
                        </option>
                        <option value="earn_random_map_xp">
                          Random Map EXP Target (Acak per Hari)
                        </option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-muted-ink mb-1">
                      Deskripsi Singkat
                    </label>
                    <input
                      type="text"
                      placeholder="contoh: Finish 2 different challenges"
                      value={form.description}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, description: e.target.value }))
                      }
                      className="w-full rounded-[10px] border border-border-gray px-3 py-2 text-xs text-deep-charcoal focus:outline-none focus:border-primary-indigo"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-muted-ink mb-1">
                        {form.activityType === "earn_random_map_xp"
                          ? "Basis Target EXP Acak"
                          : "Target Challenge"}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={form.activityType === "earn_random_map_xp" ? 30 : 1}
                          max={form.activityType === "earn_random_map_xp" ? 300 : 20}
                          value={form.targetCount}
                          onChange={(e) =>
                            setForm((f) => ({
                              ...f,
                              targetCount: Math.max(
                                1,
                                Math.min(500, Number(e.target.value) || 1)
                              ),
                            }))
                          }
                          className="w-20 rounded-[10px] border border-border-gray px-2.5 py-2 text-xs font-mono font-bold text-deep-charcoal"
                        />
                        {(form.activityType === "earn_random_map_xp"
                          ? [50, 70, 100]
                          : [2, 3, 5]
                        ).map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() =>
                              setForm((f) => ({ ...f, targetCount: preset }))
                            }
                            className={`px-2 py-1.5 rounded-[8px] border text-[11px] font-mono font-bold ${
                              form.targetCount === preset
                                ? "border-primary-indigo bg-primary-soft text-primary-indigo"
                                : "border-border-gray bg-light-gray/60 text-muted-ink"
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-muted-ink mb-1">
                        Reward EXP / Learning Map
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={500}
                        step={5}
                        value={form.rewardXpPerMap}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            rewardXpPerMap: Math.max(
                              5,
                              Math.min(500, Number(e.target.value) || 5)
                            ),
                          }))
                        }
                        className="w-full rounded-[10px] border border-border-gray px-3 py-2 text-xs font-mono font-bold text-deep-charcoal"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-muted-ink mb-1">
                        Warna Aksen Card
                      </label>
                      <div className="flex items-center gap-1.5 pt-1">
                        {ACCENT_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              setForm((f) => ({ ...f, accent: opt.id }))
                            }
                            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-[8px] border text-[11px] font-bold ${
                              form.accent === opt.id
                                ? "border-deep-charcoal bg-warm-cream text-deep-charcoal"
                                : "border-border-gray text-muted-ink"
                            }`}
                          >
                            <span className={`w-2.5 h-2.5 rounded-full ${opt.dot}`} />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Live XP for All Preview */}
                  <div className="rounded-[14px] bg-warm-cream border border-soft-yellow/70 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <XpIcon className="w-4 h-4" />
                      <span className="font-semibold text-deep-charcoal">
                        Preview XP for All:{" "}
                        <strong className="font-mono text-primary-indigo">
                          +{form.rewardXpPerMap}
                        </strong>{" "}
                        Understanding ·{" "}
                        <strong className="font-mono text-secondary-coral-dark">
                          +{form.rewardXpPerMap}
                        </strong>{" "}
                        Analyzing ·{" "}
                        <strong className="font-mono text-primary-indigo">
                          +{form.rewardXpPerMap}
                        </strong>{" "}
                        Speaking
                      </span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-pure-white border border-border-gray font-mono font-bold text-deep-charcoal">
                      Total +{totalPreviewXp} EXP
                    </span>
                  </div>

                  {/* Optional Schedule */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-muted-ink mb-1">
                        Tanggal Mulai (Opsional)
                      </label>
                      <input
                        type="date"
                        value={form.startDate}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, startDate: e.target.value }))
                        }
                        className="w-full rounded-[10px] border border-border-gray px-3 py-1.5 text-xs text-deep-charcoal"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-muted-ink mb-1">
                        Tanggal Berakhir (Opsional)
                      </label>
                      <input
                        type="date"
                        value={form.endDate}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, endDate: e.target.value }))
                        }
                        className="w-full rounded-[10px] border border-border-gray px-3 py-1.5 text-xs text-deep-charcoal"
                      />
                    </div>
                  </div>

                  {/* Save Draft / Publish / Disable Actions */}
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border-gray">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveQuest("draft")}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-border-gray bg-pure-white hover:bg-light-gray text-xs font-headline font-bold text-deep-charcoal"
                    >
                      <Save className="w-3.5 h-3.5 text-muted-ink" />
                      <span>Save Draft</span>
                    </button>
                    {form.id && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSaveQuest("disabled")}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-secondary-coral/40 bg-secondary-soft/60 hover:bg-secondary-soft text-xs font-headline font-bold text-secondary-coral-dark"
                      >
                        <PauseCircle className="w-3.5 h-3.5" />
                        <span>Disable</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveQuest("published")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white text-xs font-headline font-bold border-b-2 border-primary-indigo-dark"
                    >
                      {saving ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>Publish</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Quest Templates List */}
              <div className="flex flex-col gap-2.5">
                {templates.length === 0 ? (
                  <div className="rounded-[18px] border border-border-gray bg-pure-white py-10 text-center text-xs text-muted-ink">
                    Belum ada Daily Quest. Klik &ldquo;Buat Quest&rdquo; untuk menambahkan misi harian.
                  </div>
                ) : (
                  templates.map((item, idx) => (
                    <div
                      key={item.id}
                      className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="flex flex-col gap-1 shrink-0 pt-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => void handleMoveOrder(idx, -1)}
                            aria-label="Naikkan urutan"
                            className="w-6 h-6 rounded-[7px] border border-border-gray hover:bg-light-gray flex items-center justify-center text-muted-ink disabled:opacity-30"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === templates.length - 1}
                            onClick={() => void handleMoveOrder(idx, 1)}
                            aria-label="Turunkan urutan"
                            className="w-6 h-6 rounded-[7px] border border-border-gray hover:bg-light-gray flex items-center justify-center text-muted-ink disabled:opacity-30"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-headline font-extrabold text-sm text-deep-charcoal">
                              {item.title}
                            </p>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                item.status === "published"
                                  ? "bg-tertiary-soft text-mint-dark"
                                  : item.status === "disabled"
                                  ? "bg-secondary-soft text-secondary-coral-dark"
                                  : "bg-warning-soft text-deep-charcoal"
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <p className="text-xs text-muted-ink mt-0.5">
                            {item.description}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] font-mono font-bold">
                            <span className="px-2 py-0.5 rounded-md bg-light-gray text-deep-charcoal">
                              {item.activityType === "earn_random_map_xp"
                                ? `Random Map EXP (~${item.targetCount} EXP)`
                                : `Target: ${item.targetCount} Challenges`}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-primary-soft text-primary-indigo">
                              +{item.rewardXpPerMap} EXP / Map (Total +
                              {item.rewardXpPerMap * 3} EXP)
                            </span>
                            {(item.startDate || item.endDate) && (
                              <span className="px-2 py-0.5 rounded-md bg-warm-cream text-muted-ink">
                                {item.startDate || "..."} →{" "}
                                {item.endDate || "..."}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                        {item.status !== "published" ? (
                          <button
                            type="button"
                            onClick={() =>
                              void handleQuickStatus(item, "published")
                            }
                            className="px-2.5 py-1.5 rounded-[9px] bg-tertiary-soft hover:bg-mint-accent/60 text-mint-dark text-xs font-headline font-bold"
                          >
                            Publish
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              void handleQuickStatus(item, "disabled")
                            }
                            className="px-2.5 py-1.5 rounded-[9px] bg-light-gray hover:bg-secondary-soft text-muted-ink hover:text-secondary-coral-dark text-xs font-headline font-bold"
                          >
                            Disable
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditForm(item)}
                          aria-label="Edit quest"
                          className="w-8 h-8 rounded-[9px] border border-border-gray hover:bg-warm-cream text-muted-ink hover:text-deep-charcoal flex items-center justify-center"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(item)}
                          aria-label="Hapus quest"
                          className="w-8 h-8 rounded-[9px] border border-border-gray hover:bg-secondary-soft text-muted-ink hover:text-secondary-coral-dark flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
