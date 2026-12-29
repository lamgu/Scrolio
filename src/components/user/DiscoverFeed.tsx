"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw, ShieldCheck } from "lucide-react";
import { JupiLoader } from "@/components/shared/JupiLoader";
import type { ContentItem } from "@/lib/types";
import type { LearningMapId } from "@/lib/progression";
import { CompetencyStories } from "./CompetencyStories";
import { FeedCard } from "./FeedCard";
import { CommentsModal } from "./CommentsModal";
import { AnimatedMascotTrio } from "@/components/shared/AnimatedMascot";

interface DiscoverFeedProps {
  initialContents: ContentItem[];
  initialTotal: number;
  profileAvatar?: string;
  xpByMap?: Record<LearningMapId, number>;
  canAccessAdminDashboard?: boolean;
}

const FEED_BATCH_SIZE = 3;

export function DiscoverFeed({
  initialContents,
  initialTotal,
  profileAvatar,
  xpByMap,
  canAccessAdminDashboard = false,
}: DiscoverFeedProps) {
  const [items, setItems] = useState<ContentItem[]>(initialContents);
  const [total, setTotal] = useState<number>(initialTotal);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeCommentsItem, setActiveCommentsItem] =
    useState<ContentItem | null>(null);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const fetchingRef = useRef(false);

  useEffect(() => {
    function handleCloseModals() {
      setActiveCommentsItem(null);
    }
    window.addEventListener("scrolio:close-modals", handleCloseModals);
    return () => {
      window.removeEventListener("scrolio:close-modals", handleCloseModals);
    };
  }, []);

  const hasMore = items.length < total;

  const loadMore = useCallback(async () => {
    if (fetchingRef.current || items.length >= total) return;
    fetchingRef.current = true;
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
      setItems((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const fresh = (data.items as ContentItem[]).filter(
          (item) => !existingIds.has(item.id)
        );
        return [...prev, ...fresh];
      });
      setTotal(data.total ?? items.length + data.items.length);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat memuat feed."
      );
    } finally {
      fetchingRef.current = false;
      setLoadingMore(false);
    }
  }, [items.length, total]);

  // Automatic infinite scroll when reaching the bottom sentinel
  useEffect(() => {
    if (!hasMore) return;
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMore();
        }
      },
      { rootMargin: "320px 0px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  return (
    <div className="w-full max-w-[540px] mx-auto flex flex-col gap-5 pb-20 lg:pb-12">
      {/* Compact Story Row (Cari Kasus + 3 Competency Shortcuts) */}
      <CompetencyStories profileAvatar={profileAvatar} xpByMap={xpByMap} />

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
        <div className="rounded-[20px] border border-border-gray bg-pure-white shadow-card p-8 text-center flex flex-col items-center gap-4">
          <AnimatedMascotTrio size="sm" motion="idle" />
          <h3 className="font-headline font-extrabold text-base text-deep-charcoal">
            Belum ada postingan
          </h3>
          {canAccessAdminDashboard ? (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[12px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs border-b-2 border-primary-indigo-dark transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Admin Dashboard</span>
            </Link>
          ) : (
            <p className="text-xs text-muted-ink max-w-xs">
              Konten pembelajaran terbaru sedang disiapkan oleh tim kurator Scrolio.
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {items.map((item, idx) => (
            <div key={item.id} data-tour={idx === 0 ? "discover-feed" : undefined}>
              <FeedCard
                item={item}
                index={idx}
                isCommentsOpen={activeCommentsItem?.id === item.id}
                onOpenComments={(selected) => setActiveCommentsItem(selected)}
              />
            </div>
          ))}

          {/* Automatic Infinite Scroll Sentinel */}
          {hasMore && (
            <div
              ref={sentinelRef}
              aria-hidden="true"
              className="py-5 flex items-center justify-center"
            >
              {loadingMore && <JupiLoader size="sm" />}
            </div>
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
