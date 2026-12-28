"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { AdminActivityItem } from "@/lib/types";
import { resolveMascotAvatar } from "@/components/shared/ScrolioMascot";

const PERIOD_OPTIONS = [
  { value: "all", label: "Semua Waktu" },
  { value: "today", label: "Hari Ini" },
  { value: "7d", label: "7 Hari Terakhir" },
  { value: "30d", label: "30 Hari Terakhir" },
] as const;

const ACTIVITY_LABELS: Record<
  AdminActivityItem["activity_type"],
  { label: string; badge: string }
> = {
  challenge_started: {
    label: "Membuka Tantangan",
    badge: "bg-warning-soft text-deep-charcoal",
  },
  challenge_completed: {
    label: "Tantangan Selesai",
    badge: "bg-tertiary-soft text-mint-dark",
  },
  evaluation: {
    label: "Hasil Evaluasi",
    badge: "bg-primary-soft text-primary-indigo",
  },
  account_created: {
    label: "Registrasi",
    badge: "bg-light-gray text-muted-ink",
  },
};

function formatTimestamp(iso: string): string {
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

export function AdminActivitySection() {
  const [items, setItems] = useState<AdminActivityItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const limit = 15;

  const loadActivities = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        period,
      });
      if (search.trim()) params.set("q", search.trim());

      const res = await fetch(`/api/admin/activities?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memuat aktivitas pengguna.");
        return;
      }
      setItems(data.items || []);
      setTotal(Number(data.total || 0));
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, [page, period, search]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <section className="rounded-[20px] border border-border-gray bg-pure-white overflow-hidden">
      <div className="p-5 border-b border-border-gray flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-[12px] bg-primary-soft text-primary-indigo flex items-center justify-center">
            <Activity className="w-4 h-4" />
          </span>
          <div>
            <h2 className="font-headline font-extrabold text-base text-deep-charcoal">
              User Activity Monitoring
            </h2>
            <p className="text-xs text-muted-ink">
              Pantau aktivitas aktual pengguna, konten yang dibuka, tantangan, dan evaluasi.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-subtle-ink absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama, email, konten..."
              className="w-full pl-9 pr-3 py-2 rounded-[10px] border border-border-gray bg-light-gray/60 text-xs focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-primary-indigo/25"
            />
          </div>

          <select
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value);
              setPage(1);
            }}
            aria-label="Filter periode aktivitas"
            className="px-3 py-2 rounded-[10px] border border-border-gray bg-pure-white text-xs font-semibold text-deep-charcoal"
          >
            {PERIOD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error ? (
        <div className="p-8 text-center text-xs text-secondary-coral-dark">{error}</div>
      ) : loading ? (
        <div className="p-10 text-center text-xs text-muted-ink">
          Memuat aktivitas pengguna...
        </div>
      ) : items.length === 0 ? (
        <div className="p-10 text-center text-xs text-muted-ink">
          Tidak ada aktivitas yang cocok dengan filter.
        </div>
      ) : (
        <div className="divide-y divide-border-gray">
          {items.map((item) => {
            const meta = ACTIVITY_LABELS[item.activity_type];
            return (
              <div
                key={item.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-light-gray/40"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <img
                    src={resolveMascotAvatar(item.user_avatar)}
                    alt={item.user_name}
                    className="w-9 h-9 rounded-full object-contain border border-border-gray bg-light-gray p-0.5 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-headline font-bold text-deep-charcoal">
                        {item.user_name}
                      </span>
                      <span className="text-[11px] text-muted-ink">
                        ({item.user_email})
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.badge}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-deep-charcoal mt-0.5 truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-muted-ink">{item.detail}</p>
                  </div>
                </div>

                <span className="text-[11px] font-mono text-subtle-ink shrink-0">
                  {formatTimestamp(item.created_at)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      <div className="px-5 py-3 border-t border-border-gray bg-light-gray/40 flex items-center justify-between text-xs text-muted-ink">
        <span>
          Total <strong>{total}</strong> aktivitas • Halaman {page} dari {totalPages}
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
  );
}
