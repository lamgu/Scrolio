"use client";

import { useCallback, useEffect, useState } from "react";
import { Award, ChevronLeft, ChevronRight, Eye, Search, X } from "lucide-react";
import type { AdminEvaluationItem } from "@/lib/types";

const COMPETENCY_LABELS: Record<AdminEvaluationItem["competency"], string> = {
  "understanding-problems": "Understanding Problems",
  "analyzing-perspectives": "Analyzing Perspectives",
  speaking: "Speaking",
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

export function AdminEvaluationsSection() {
  const [items, setItems] = useState<AdminEvaluationItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [competency, setCompetency] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AdminEvaluationItem | null>(null);
  const limit = 12;

  const loadEvaluations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (search.trim()) params.set("q", search.trim());
      if (competency !== "all") params.set("competency", competency);
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);

      const res = await fetch(`/api/admin/evaluations?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memuat hasil evaluasi.");
        return;
      }
      setItems(data.items || []);
      setTotal(Number(data.total || 0));
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, [competency, dateFrom, dateTo, page, search]);

  useEffect(() => {
    loadEvaluations();
  }, [loadEvaluations]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <>
      <section className="rounded-[20px] border border-border-gray bg-pure-white overflow-hidden">
        <div className="p-5 border-b border-border-gray flex flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-[12px] bg-primary-soft text-primary-indigo flex items-center justify-center">
              <Award className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-headline font-extrabold text-base text-deep-charcoal">
                Evaluation Monitoring (Read-Only)
              </h2>
              <p className="text-xs text-muted-ink">
                Pantau hasil evaluasi pengguna secara objektif tanpa mengubah skor asli.
              </p>
            </div>
          </div>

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
                placeholder="Cari pengguna, email, atau konten..."
                className="w-full pl-9 pr-3 py-2 rounded-[10px] border border-border-gray bg-light-gray/60 text-xs focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-primary-indigo/25"
              />
            </div>

            <select
              value={competency}
              onChange={(e) => {
                setCompetency(e.target.value);
                setPage(1);
              }}
              aria-label="Filter kompetensi"
              className="px-3 py-2 rounded-[10px] border border-border-gray bg-pure-white text-xs font-semibold text-deep-charcoal"
            >
              <option value="all">Semua Kompetensi</option>
              <option value="understanding-problems">Understanding Problems</option>
              <option value="analyzing-perspectives">Analyzing Perspectives</option>
              <option value="speaking">Speaking</option>
            </select>

            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              aria-label="Dari tanggal"
              className="px-2.5 py-2 rounded-[10px] border border-border-gray bg-pure-white text-xs text-deep-charcoal"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              aria-label="Sampai tanggal"
              className="px-2.5 py-2 rounded-[10px] border border-border-gray bg-pure-white text-xs text-deep-charcoal"
            />
          </div>
        </div>

        {error ? (
          <div className="p-8 text-center text-xs text-secondary-coral-dark">{error}</div>
        ) : loading ? (
          <div className="p-10 text-center text-xs text-muted-ink">
            Memuat hasil evaluasi...
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-xs text-muted-ink">
            Belum ada hasil evaluasi yang cocok.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-gray bg-light-gray/60 text-[11px] font-headline font-bold uppercase tracking-wider text-muted-ink">
                  <th className="py-3 px-4">Pengguna</th>
                  <th className="py-3 px-4">Konten</th>
                  <th className="py-3 px-4">Kompetensi</th>
                  <th className="py-3 px-4">Skor</th>
                  <th className="py-3 px-4">Waktu</th>
                  <th className="py-3 px-4 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-gray text-xs">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-warm-cream/40">
                    <td className="py-3 px-4">
                      <p className="font-headline font-bold text-deep-charcoal">
                        {item.user_name}
                      </p>
                      <p className="text-[11px] text-muted-ink">{item.user_email}</p>
                    </td>
                    <td className="py-3 px-4 max-w-[220px]">
                      <p className="font-semibold text-deep-charcoal truncate">
                        {item.content_title}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-[11px] font-bold">
                        {COMPETENCY_LABELS[item.competency]}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono font-bold text-sm text-deep-charcoal tabular-nums">
                        {item.final_score}/100
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-muted-ink">
                      {formatDateTime(item.created_at)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-border-gray bg-pure-white hover:bg-primary-soft hover:text-primary-indigo text-xs font-semibold transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Lihat</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-5 py-3 border-t border-border-gray bg-light-gray/40 flex items-center justify-between text-xs text-muted-ink">
          <span>
            Total <strong>{total}</strong> evaluasi • Halaman {page} dari {totalPages}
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

      {/* Read-Only Evaluation Detail Modal */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-deep-charcoal/50"
          onClick={() => setSelected(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-[20px] bg-pure-white border border-border-gray p-6 flex flex-col gap-4 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="px-2.5 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-[11px] font-bold">
                  {COMPETENCY_LABELS[selected.competency]}
                </span>
                <h3 className="font-headline font-extrabold text-lg text-deep-charcoal mt-1.5">
                  {selected.content_title}
                </h3>
                <p className="text-xs text-muted-ink">
                  {selected.user_name} ({selected.user_email}) •{" "}
                  {formatDateTime(selected.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Tutup detail evaluasi"
                className="w-8 h-8 rounded-[10px] border border-border-gray flex items-center justify-center text-muted-ink hover:text-deep-charcoal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-[14px] bg-warm-cream border border-border-gray p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] text-muted-ink">Skor Akhir</p>
                <p className="font-mono font-extrabold text-2xl text-primary-indigo tabular-nums">
                  {selected.final_score}/100
                </p>
              </div>
              <div className="text-right text-[11px] text-muted-ink">
                <p>Sumber: {selected.evaluation_source}</p>
                {selected.model_used && <p>Model: {selected.model_used}</p>}
              </div>
            </div>

            {selected.feedback && (
              <div className="rounded-[14px] border border-border-gray p-3.5 text-xs text-deep-charcoal leading-relaxed">
                <p className="font-headline font-bold mb-1">Ringkasan Umpan Balik</p>
                <p className="text-muted-ink">{selected.feedback}</p>
              </div>
            )}

            {selected.component_scores.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="font-headline font-bold text-xs text-deep-charcoal">
                  Rincian Rubrik
                </p>
                {selected.component_scores.map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-[12px] border border-border-gray p-3 text-xs flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between font-bold text-deep-charcoal">
                      <span>
                        {c.name} ({c.weight}%)
                      </span>
                      <span className="font-mono text-primary-indigo">{c.score}/100</span>
                    </div>
                    {c.reason && <p className="text-muted-ink">{c.reason}</p>}
                    {c.evidence && (
                      <p className="text-[11px] text-mint-dark">
                        Bukti: &ldquo;{c.evidence}&rdquo;
                      </p>
                    )}
                    {c.missing && (
                      <p className="text-[11px] text-secondary-coral-dark">
                        Catatan: {c.missing}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
