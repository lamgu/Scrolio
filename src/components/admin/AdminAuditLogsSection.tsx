"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, History, Search } from "lucide-react";
import type { AdminAuditLogItem } from "@/lib/types";

const ACTION_LABELS: Record<
  AdminAuditLogItem["action"],
  { label: string; badge: string }
> = {
  user_updated: {
    label: "Perubahan Data",
    badge: "bg-primary-soft text-primary-indigo",
  },
  user_activated: {
    label: "Aktivasi Akun",
    badge: "bg-tertiary-soft text-mint-dark",
  },
  user_deactivated: {
    label: "Penonaktifan Akun",
    badge: "bg-warning-soft text-deep-charcoal",
  },
  user_deleted: {
    label: "Penghapusan Akun",
    badge: "bg-secondary-soft text-secondary-coral-dark",
  },
};

function formatDateTime(iso: string): string {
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

export function AdminAuditLogsSection() {
  const [items, setItems] = useState<AdminAuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const limit = 15;

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (search.trim()) params.set("q", search.trim());
      if (actionFilter !== "all") params.set("action", actionFilter);

      const res = await fetch(`/api/admin/audit-logs?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memuat audit log.");
        return;
      }
      setItems(data.items || []);
      setTotal(Number(data.total || 0));
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, [actionFilter, page, search]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <section className="rounded-[20px] border border-border-gray bg-pure-white overflow-hidden">
      <div className="p-5 border-b border-border-gray flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-[12px] bg-primary-soft text-primary-indigo flex items-center justify-center">
            <History className="w-4 h-4" />
          </span>
          <div>
            <h2 className="font-headline font-extrabold text-base text-deep-charcoal">
              Audit Log Tindakan Administratif
            </h2>
            <p className="text-xs text-muted-ink">
              Catatan perubahan data pengguna, aktivasi, penonaktifan, dan penghapusan akun.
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
              placeholder="Cari admin, target, detail..."
              className="w-full pl-9 pr-3 py-2 rounded-[10px] border border-border-gray bg-light-gray/60 text-xs focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-primary-indigo/25"
            />
          </div>

          <select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter jenis tindakan"
            className="px-3 py-2 rounded-[10px] border border-border-gray bg-pure-white text-xs font-semibold text-deep-charcoal"
          >
            <option value="all">Semua Tindakan</option>
            <option value="user_updated">Perubahan Data</option>
            <option value="user_activated">Aktivasi Akun</option>
            <option value="user_deactivated">Penonaktifan Akun</option>
            <option value="user_deleted">Penghapusan Akun</option>
          </select>
        </div>
      </div>

      {error ? (
        <div className="p-8 text-center text-xs text-secondary-coral-dark">{error}</div>
      ) : loading ? (
        <div className="p-10 text-center text-xs text-muted-ink">
          Memuat audit log...
        </div>
      ) : items.length === 0 ? (
        <div className="p-10 text-center text-xs text-muted-ink">
          Belum ada catatan audit log.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-gray bg-light-gray/60 text-[11px] font-headline font-bold uppercase tracking-wider text-muted-ink">
                <th className="py-3 px-4">Waktu</th>
                <th className="py-3 px-4">Admin</th>
                <th className="py-3 px-4">Tindakan</th>
                <th className="py-3 px-4">Target Pengguna</th>
                <th className="py-3 px-4">Hasil</th>
                <th className="py-3 px-4">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-gray text-xs">
              {items.map((log) => {
                const actionMeta = ACTION_LABELS[log.action];
                return (
                  <tr key={log.id} className="hover:bg-warm-cream/40">
                    <td className="py-3 px-4 font-mono text-[11px] text-muted-ink whitespace-nowrap">
                      {formatDateTime(log.created_at)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-headline font-bold text-deep-charcoal">
                        {log.admin_name}
                      </p>
                      <p className="text-[11px] text-muted-ink">{log.admin_email}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${actionMeta.badge}`}
                      >
                        {actionMeta.label}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-deep-charcoal">
                        {log.target_user_name}
                      </p>
                      <p className="text-[11px] text-muted-ink">{log.target_user_email}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          log.status === "success"
                            ? "bg-tertiary-soft text-mint-dark"
                            : "bg-secondary-soft text-secondary-coral-dark"
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-muted-ink max-w-[260px]">
                      {log.details}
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
          Total <strong>{total}</strong> log • Halaman {page} dari {totalPages}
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
