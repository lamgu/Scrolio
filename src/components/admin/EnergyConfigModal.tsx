"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { EnergyIcon } from "@/components/shared/EnergyIcon";
import type { EnergySystemConfig } from "@/lib/energy";

interface EnergyConfigModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: (config: EnergySystemConfig) => void;
}

export function EnergyConfigModal({
  open,
  onClose,
  onSaved,
}: EnergyConfigModalProps) {
  const [maxEnergy, setMaxEnergy] = useState(5);
  const [challengeCost, setChallengeCost] = useState(1);
  const [recoveryMinutes, setRecoveryMinutes] = useState(180);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setLoading(true);
    fetch("/api/admin/energy-config", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data?.config) {
          setMaxEnergy(data.config.maxEnergy);
          setChallengeCost(data.config.challengeCost);
          setRecoveryMinutes(data.config.recoveryIntervalMinutes);
        }
      })
      .catch(() => setError("Gagal memuat pengaturan energi."))
      .finally(() => setLoading(false));
  }, [open]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/energy-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          maxEnergy: Number(maxEnergy),
          challengeCost: Number(challengeCost),
          recoveryIntervalMinutes: Number(recoveryMinutes),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Gagal menyimpan pengaturan energi.");
        return;
      }
      onSaved(data.config);
      onClose();
    } catch {
      setError("Koneksi gagal saat menyimpan pengaturan energi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="energy-config-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-deep-charcoal/50"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[22px] bg-pure-white border border-border-gray shadow-xl p-6 flex flex-col gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-[12px] bg-warning-soft flex items-center justify-center">
              <EnergyIcon className="w-5 h-5" />
            </span>
            <h2
              id="energy-config-title"
              className="font-headline font-extrabold text-lg text-deep-charcoal"
            >
              Pengaturan Energi
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 rounded-full bg-light-gray hover:bg-primary-soft text-muted-ink flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="rounded-[12px] border border-secondary-coral/40 bg-secondary-soft px-3.5 py-2.5 flex items-center gap-2 text-xs text-deep-charcoal">
            <AlertCircle className="w-4 h-4 text-secondary-coral-dark shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="max-energy"
              className="font-headline font-bold text-xs text-deep-charcoal"
            >
              Maximum Energy (1–20)
            </label>
            <input
              id="max-energy"
              type="number"
              min={1}
              max={20}
              disabled={loading}
              value={maxEnergy}
              onChange={(e) => setMaxEnergy(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-border-gray bg-light-gray/50 font-mono text-sm text-deep-charcoal focus:bg-pure-white focus:outline-none focus:border-primary-indigo"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="challenge-cost"
              className="font-headline font-bold text-xs text-deep-charcoal"
            >
              Energy Cost per Challenge
            </label>
            <input
              id="challenge-cost"
              type="number"
              min={1}
              max={10}
              disabled={loading}
              value={challengeCost}
              onChange={(e) => setChallengeCost(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-border-gray bg-light-gray/50 font-mono text-sm text-deep-charcoal focus:bg-pure-white focus:outline-none focus:border-primary-indigo"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="recovery-mins"
              className="font-headline font-bold text-xs text-deep-charcoal"
            >
              Recovery Interval (menit per +1 energi — default 180 = 3 jam)
            </label>
            <input
              id="recovery-mins"
              type="number"
              min={1}
              max={1440}
              disabled={loading}
              value={recoveryMinutes}
              onChange={(e) => setRecoveryMinutes(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-border-gray bg-light-gray/50 font-mono text-sm text-deep-charcoal focus:bg-pure-white focus:outline-none focus:border-primary-indigo"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[12px] border border-border-gray text-xs font-bold text-muted-ink hover:bg-light-gray"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[12px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs border-b-2 border-primary-indigo-dark disabled:opacity-60"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{saving ? "Menyimpan..." : "Simpan"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
