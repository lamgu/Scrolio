"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  ExternalLink,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Send,
  Sparkles,
} from "lucide-react";
import type { ContentItem } from "@/lib/types";
import { InstagramEmbed } from "@/components/shared/InstagramEmbed";

interface FeedCardProps {
  item: ContentItem;
  index: number;
  onOpenComments: (item: ContentItem) => void;
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}j`;
  const days = Math.floor(hours / 24);
  return `${days}h`;
}

export function FeedCard({ item, index, onOpenComments }: FeedCardProps) {
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const handle = item.creator_name.replace(/^@/, "");
  const initials = handle.slice(0, 2).toUpperCase();
  const commentCount = item.selected_comments?.length ?? 0;

  function handleLike() {
    setLiked((prev) => !prev);
    // Open the original Instagram post so user can like it directly on Instagram
    if (item.instagram_url) {
      window.open(item.instagram_url, "_blank", "noopener,noreferrer");
    }
  }

  async function handleShare() {
    const shareUrl = `${window.location.origin}/challenge/${item.id}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: item.title,
          url: shareUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore cancelled share
    }
  }

  return (
    <article className="bg-pure-white border border-border-gray rounded-[20px] shadow-card overflow-hidden flex flex-col">
      {/* Minimal Instagram-style Header */}
      <header className="relative flex items-center justify-between gap-2 px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full p-[2px] bg-primary-indigo shrink-0">
            <div className="w-full h-full rounded-full bg-warm-cream border border-pure-white flex items-center justify-center font-headline font-extrabold text-xs text-primary-indigo">
              {initials}
            </div>
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-headline font-bold text-sm text-deep-charcoal truncate">
              {handle}
            </span>
            <span className="text-xs text-subtle-ink shrink-0">
              • {formatRelativeTime(item.created_at)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="Opsi postingan"
          aria-expanded={menuOpen}
          className="w-8 h-8 rounded-full text-muted-ink hover:text-deep-charcoal hover:bg-light-gray flex items-center justify-center transition-colors shrink-0"
        >
          <MoreHorizontal className="w-5 h-5" />
        </button>

        {menuOpen && (
          <div className="absolute right-4 top-12 z-20 w-44 rounded-[14px] border border-border-gray bg-pure-white shadow-soft p-1.5 flex flex-col gap-0.5">
            <Link
              href={`/challenge/${item.id}`}
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-[10px] text-xs font-semibold text-primary-indigo hover:bg-primary-soft transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Mulai Challenge</span>
            </Link>
            <a
              href={item.instagram_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-[10px] text-xs font-semibold text-deep-charcoal hover:bg-light-gray transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-muted-ink" />
              <span>Buka di Instagram</span>
            </a>
          </div>
        )}
      </header>

      {/* Edge-to-Edge Media Only (Official Instagram Embed) */}
      <InstagramEmbed
        url={item.instagram_url}
        thumbnailUrl={item.thumbnail_url}
        title={item.title}
        eager={index === 0}
      />

      {/* Instagram-style Internal Action Icons + Title Only */}
      <div className="px-4 pt-3 pb-4 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {/* Like -> redirects to original Instagram post */}
            <button
              type="button"
              onClick={handleLike}
              aria-label="Sukai di Instagram"
              title="Sukai di Instagram"
              className={`inline-flex items-center gap-1.5 transition-transform active:scale-90 ${
                liked
                  ? "text-secondary-coral"
                  : "text-deep-charcoal hover:text-secondary-coral"
              }`}
            >
              <Heart
                className={`w-[23px] h-[23px] ${
                  liked ? "fill-secondary-coral" : ""
                }`}
                strokeWidth={2}
              />
            </button>

            {/* Comment -> opens internal Scrolio Comments Modal */}
            <button
              type="button"
              onClick={() => onOpenComments(item)}
              aria-label="Buka komentar"
              title="Komentar"
              className="inline-flex items-center gap-1.5 text-deep-charcoal hover:text-primary-indigo transition-transform active:scale-90"
            >
              <MessageCircle className="w-[23px] h-[23px]" strokeWidth={2} />
              {commentCount > 0 && (
                <span className="font-mono text-xs font-semibold tabular-nums">
                  {commentCount}
                </span>
              )}
            </button>

            {/* Share -> internal Scrolio share */}
            <button
              type="button"
              onClick={handleShare}
              aria-label="Bagikan postingan"
              title="Bagikan"
              className="inline-flex items-center gap-1.5 text-deep-charcoal hover:text-primary-indigo transition-transform active:scale-90"
            >
              <Send className="w-[22px] h-[22px]" strokeWidth={2} />
              {copied && (
                <span className="text-[11px] font-semibold text-primary-indigo">
                  Disalin
                </span>
              )}
            </button>
          </div>

          {/* Internal Bookmark */}
          <button
            type="button"
            onClick={() => setSaved((s) => !s)}
            aria-label={saved ? "Hapus simpanan" : "Simpan"}
            aria-pressed={saved}
            className={`transition-transform active:scale-90 ${
              saved
                ? "text-primary-indigo"
                : "text-deep-charcoal hover:text-primary-indigo"
            }`}
          >
            <Bookmark
              className={`w-[22px] h-[22px] ${saved ? "fill-primary-indigo" : ""}`}
              strokeWidth={2}
            />
          </button>
        </div>

        {/* Title Only (Instagram caption line format, zero unnecessary subtitles) */}
        <p className="text-sm text-deep-charcoal leading-snug pt-0.5">
          <span className="font-headline font-bold mr-1.5">{handle}</span>
          <span className="font-medium">{item.title}</span>
        </p>

        {/* Clean Instagram-style link to open in-app Admin-curated comments */}
        {commentCount > 0 && (
          <button
            type="button"
            onClick={() => onOpenComments(item)}
            className="text-xs font-medium text-muted-ink hover:text-deep-charcoal text-left w-fit transition-colors"
          >
            Lihat {commentCount} komentar
          </button>
        )}
      </div>
    </article>
  );
}
