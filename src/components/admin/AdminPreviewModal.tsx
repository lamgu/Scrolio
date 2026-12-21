"use client";

import { Bookmark, Eye, Heart, MessageCircle, Send, X } from "lucide-react";
import type { ContentItem } from "@/lib/types";
import { InstagramEmbed } from "@/components/shared/InstagramEmbed";

interface AdminPreviewModalProps {
  item: ContentItem | null;
  onClose: () => void;
}

export function AdminPreviewModal({ item, onClose }: AdminPreviewModalProps) {
  if (!item) return null;

  const handle = item.creator_name.replace(/^@/, "");
  const initials = handle.slice(0, 2).toUpperCase();
  const commentCount = item.selected_comments?.length ?? 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-preview-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-deep-charcoal/50"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[24px] bg-pure-white border border-border-gray shadow-xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-20 px-5 py-3.5 bg-pure-white border-b border-border-gray flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-primary-indigo" />
            <h2
              id="admin-preview-title"
              className="font-headline font-extrabold text-base text-deep-charcoal"
            >
              Preview Feed
            </h2>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                item.status === "published"
                  ? "bg-mint-accent text-deep-charcoal"
                  : "bg-warning-soft text-deep-charcoal"
              }`}
            >
              {item.status === "published" ? "Published" : "Draft"}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup preview"
            className="w-8 h-8 rounded-full bg-light-gray hover:bg-primary-soft text-muted-ink flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5">
          <article className="rounded-[20px] border border-border-gray bg-pure-white overflow-hidden flex flex-col">
            <div className="flex items-center gap-2.5 px-4 py-3">
              <div className="w-9 h-9 rounded-full p-[2px] bg-primary-indigo shrink-0">
                <div className="w-full h-full rounded-full bg-warm-cream border border-pure-white flex items-center justify-center font-headline font-extrabold text-xs text-primary-indigo">
                  {initials}
                </div>
              </div>
              <span className="font-headline font-bold text-sm text-deep-charcoal">
                {handle}
              </span>
            </div>

            <InstagramEmbed
              url={item.instagram_url}
              thumbnailUrl={item.thumbnail_url}
              title={item.title}
              compact
              eager
            />

            <div className="px-4 pt-3 pb-4 flex flex-col gap-2">
              <div className="flex items-center justify-between text-deep-charcoal">
                <div className="flex items-center gap-4">
                  <Heart className="w-[22px] h-[22px]" />
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle className="w-[22px] h-[22px]" />
                    {commentCount > 0 && (
                      <span className="font-mono text-xs font-semibold">
                        {commentCount}
                      </span>
                    )}
                  </span>
                  <Send className="w-[21px] h-[21px]" />
                </div>
                <Bookmark className="w-[21px] h-[21px]" />
              </div>

              <p className="text-sm text-deep-charcoal leading-snug pt-0.5">
                <span className="font-headline font-bold mr-1.5">{handle}</span>
                <span className="font-medium">{item.title}</span>
              </p>

              {commentCount > 0 && (
                <div className="mt-1 pt-2 border-t border-border-gray/80 flex flex-col gap-1.5">
                  {item.selected_comments.map((c, idx) => (
                    <p key={idx} className="text-xs text-deep-charcoal/90">
                      <strong className="font-headline mr-1">
                        {c.author.replace(/^@/, "")}
                      </strong>
                      {c.text}
                    </p>
                  ))}
                </div>
              )}
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
