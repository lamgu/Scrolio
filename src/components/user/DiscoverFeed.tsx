"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw, ShieldCheck } from "lucide-react";
import type { ContentItem } from "@/lib/types";
import { CompetencyStories } from "./CompetencyStories";
import { FeedCard } from "./FeedCard";
import { CommentsModal } from "./CommentsModal";

interface DiscoverFeedProps {
  initialContents: ContentItem[];
  initialTotal: number;
  profileAvatar?: string;
}

const FEED_BATCH_SIZE = 3;

export function DiscoverFeed({
  initialContents,
  initialTotal,
  profileAvatar,
}: DiscoverFeedProps) {
  const [items, setItems] = useState<ContentItem[]>(initialContents);
  const [total, setTotal] = useState<number>(initialTotal);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeCommentsItem, setActiveCommentsItem] =
    useState<ContentItem | null>(null);

  const loadMore = useCallback(async () => {
    setLoadingMore(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        limit: String(FEED_BATCH_SIZE),
        offset: String(items.length),
      });
      const res = await fetch(`/api/contents?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error("Gagal memuat feed.");
      }
      const data = await res.json();
      setItems((prev) => [...prev, ...data.items]);
      setTotal(data.total ?? items.length + data.items.length);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat memuat feed."
      );
    } finally {
      setLoadingMore(false);
    }
  }, [items.length]);

  const hasMore = items.length < total;

  return (
    <div className="w-full max-w-[540px] mx-auto flex flex-col gap-5 pb-20 lg:pb-12">
      {/* Compact Story Row (Cari Kasus + 3 Competency Shortcuts) */}
      <CompetencyStories profileAvatar={profileAvatar} />

      {/* Error State */}
      {error && (
        <div className="rounded-[16px] border border-secondary-coral/40 bg-secondary-soft p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-secondary-coral-dark shrink-0" />
            <p className="text-sm text-deep-charcoal font-medium">{error}</p>
          </div>
          <button
            type="button"
            onClick={loadMore}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-pure-white border border-border-gray text-xs font-semibold text-deep-charcoal"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Ulangi</span>
          </button>
        </div>
      )}

      {/* Feed Content */}
      {items.length === 0 ? (
        <div className="rounded-[20px] border border-border-gray bg-pure-white shadow-card p-8 text-center flex flex-col items-center gap-3">
          <img
            src="/images/scrolio-mascot.png"
            alt="Scrolio"
            width={72}
            height={72}
            className="w-18 h-18 rounded-full object-cover bg-warm-cream border border-border-gray"
          />
          <h3 className="font-headline font-extrabold text-base text-deep-charcoal">
            Belum ada postingan
          </h3>
          <Link
            href="/admin/login"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[12px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs border-b-2 border-primary-indigo-dark transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Admin Dashboard</span>
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {items.map((item, idx) => (
            <FeedCard
              key={item.id}
              item={item}
              index={idx}
              onOpenComments={(selected) => setActiveCommentsItem(selected)}
            />
          ))}

          {hasMore && (
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="w-full py-3 rounded-[14px] border border-border-gray bg-pure-white hover:bg-primary-soft/50 text-sm font-headline font-bold text-primary-indigo transition-colors disabled:opacity-60"
            >
              {loadingMore ? "Memuat..." : "Muat lainnya"}
            </button>
          )}
        </div>
      )}

      {/* In-App Comments Modal */}
      <CommentsModal
        item={activeCommentsItem}
        onClose={() => setActiveCommentsItem(null)}
      />
    </div>
  );
}
