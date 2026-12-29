"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowRight, HelpCircle, MessageSquare, X } from "lucide-react";
import type { ContentItem } from "@/lib/types";
import { InstagramEmbed } from "@/components/shared/InstagramEmbed";
import { XpIcon } from "@/components/shared/XpIcon";

interface ContentDetailModalProps {
  item: ContentItem | null;
  onClose: () => void;
}

export function ContentDetailModal({ item, onClose }: ContentDetailModalProps) {
  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-deep-charcoal/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[24px] bg-pure-white border border-border-gray shadow-xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-3 px-5 py-4 bg-pure-white/95 backdrop-blur-sm border-b border-border-gray">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-xs font-bold">
              {item.category_name}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-light-gray text-deep-charcoal text-xs font-semibold border border-border-gray">
              {item.difficulty}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-warning-soft text-deep-charcoal font-mono text-xs font-semibold tabular-nums">
              <XpIcon className="w-3.5 h-3.5" />+{item.xp_reward} XP
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail konten"
            className="w-9 h-9 rounded-full bg-light-gray hover:bg-primary-soft text-muted-ink hover:text-deep-charcoal flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 flex flex-col gap-5">
          <div>
            <p className="text-xs font-semibold text-muted-ink mb-1">
              Sumber: {item.creator_name}
            </p>
            <h2
              id="detail-modal-title"
              className="font-headline font-extrabold text-xl text-deep-charcoal leading-snug"
            >
              {item.title}
            </h2>
            <p className="text-sm text-muted-ink leading-relaxed mt-2">
              {item.context}
            </p>
          </div>

          {/* Official Instagram Embed */}
          <InstagramEmbed
            url={item.instagram_url}
            thumbnailUrl={item.thumbnail_url}
            title={item.title}
            compact
            eager
          />

          {/* Selected Comments */}
          {item.selected_comments.length > 0 && (
            <div className="rounded-[16px] border border-border-gray bg-warm-cream p-4 flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-primary-indigo" />
                <h3 className="font-headline font-bold text-sm text-deep-charcoal">
                  Komentar Pilihan Admin ({item.selected_comments.length})
                </h3>
              </div>
              <div className="flex flex-col gap-2.5">
                {item.selected_comments.map((comment, idx) => (
                  <div
                    key={idx}
                    className="rounded-[12px] bg-pure-white border border-border-gray p-3"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-headline font-bold text-xs text-deep-charcoal">
                        @{comment.author.replace(/^@/, "")}
                      </span>
                      {comment.perspective && (
                        <span className="px-2 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-[10px] font-bold">
                          {comment.perspective}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-ink leading-relaxed">
                      &ldquo;{comment.text}&rdquo;
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Challenge Questions Preview */}
          {item.challenge_questions.length > 0 && (
            <div className="rounded-[16px] border border-border-gray bg-light-gray/60 p-4 flex flex-col gap-2.5">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-secondary-coral" />
                <h3 className="font-headline font-bold text-sm text-deep-charcoal">
                  Pertanyaan Pemantik Challenge
                </h3>
              </div>
              <ul className="flex flex-col gap-2 list-disc list-inside text-xs text-muted-ink">
                {item.challenge_questions.map((q, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {q}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Sticky Footer CTA */}
        <div className="sticky bottom-0 px-5 py-4 bg-pure-white border-t border-border-gray flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-[14px] border border-border-gray text-sm font-semibold text-muted-ink hover:text-deep-charcoal hover:bg-light-gray transition-colors"
          >
            Tutup
          </button>
          <Link
            href={`/challenge/${item.id}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[14px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-sm border-b-2 border-primary-indigo-dark transition-colors"
          >
            <span>Start Challenge</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
