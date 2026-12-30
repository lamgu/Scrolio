"use client";

import Link from "next/link";
import { ArrowLeft, MessageCircle } from "lucide-react";
import type { ContentItem } from "@/lib/types";
import { ChallengeTimer } from "./ChallengeTimer";
import { InstagramEmbed } from "@/components/shared/InstagramEmbed";
import { CardDeckSwitcher } from "./CardDeckSwitcher";

interface ChallengeLayoutProps {
  content: ContentItem;
  currentStep: 1 | 2 | 3;
  secondsLeft: number;
  children: React.ReactNode;
}

const AVATAR_TONES = [
  "bg-primary-soft text-primary-indigo",
  "bg-secondary-soft text-secondary-coral-dark",
  "bg-tertiary-soft text-mint-dark",
];

/**
 * Clean distraction-free challenge layout:
 * - Minimal top bar: ONLY Back to Discover + Continuous Timer.
 * - 3 Connected Circles live prominently inside the page canvas.
 * - Stage 1 & 2 use CardDeckSwitcher: Question Card on top, compact split Post + Comments Card underneath.
 * - Stage 3 (Speaking / Camera) renders focused without the post card.
 */
export function ChallengeLayout({
  content,
  currentStep,
  secondsLeft,
  children,
}: ChallengeLayoutProps) {
  const handle = content.creator_name.replace(/^@/, "");
  const initials = handle.slice(0, 2).toUpperCase();
  const comments = content.selected_comments || [];
  const showDeck = currentStep !== 3;

  const postDeckCard = (
    <article className="max-h-full overflow-y-auto sm:max-h-none sm:overflow-hidden rounded-[22px] sm:rounded-[24px] border border-border-gray bg-pure-white shadow-card grid grid-cols-1 md:grid-cols-12">
      {/* Left: Compact Instagram Media (~360px wide on desktop) */}
      <div className="md:col-span-6 bg-light-gray/40 flex items-center justify-center overflow-hidden">
        <div className="w-full">
          <InstagramEmbed
            url={content.instagram_url}
            thumbnailUrl={content.thumbnail_url}
            title={content.title}
            compact
            eager
          />
        </div>
      </div>

      {/* Right: Creator Header, Title & Immediate Comments List */}
      <div className="md:col-span-6 border-t md:border-t-0 md:border-l border-border-gray bg-pure-white flex flex-col max-h-[440px]">
        {/* Creator Header */}
        <div className="px-4 py-3 border-b border-border-gray flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-full p-[1.5px] bg-primary-indigo shrink-0">
            <div className="w-full h-full rounded-full bg-warm-cream border border-pure-white flex items-center justify-center font-headline font-extrabold text-[11px] text-primary-indigo">
              {initials}
            </div>
          </div>
          <span className="font-headline font-bold text-sm text-deep-charcoal truncate">
            {handle}
          </span>
        </div>

        {/* Scrollable Title + Curated Comments */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 flex flex-col gap-3.5">
          {/* Post Title */}
          <p className="text-[13.5px] text-deep-charcoal leading-snug pb-3 border-b border-border-gray/80">
            <span className="font-headline font-bold mr-1.5">{handle}</span>
            <span className="font-medium">{content.title}</span>
          </p>

          {/* Immediate Comments beside Post */}
          {comments.length === 0 ? (
            <div className="py-8 text-center flex flex-col items-center gap-1.5 text-subtle-ink">
              <MessageCircle className="w-6 h-6" />
              <span className="text-xs font-medium">Belum ada komentar</span>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {comments.map((comment, idx) => {
                const authorHandle = comment.author.replace(/^@/, "");
                const authorInit = authorHandle.slice(0, 2).toUpperCase();
                const tone = AVATAR_TONES[idx % AVATAR_TONES.length];

                return (
                  <div key={idx} className="flex items-start gap-2.5">
                    <span
                      className={`w-7 h-7 rounded-full font-headline font-extrabold text-[10px] flex items-center justify-center shrink-0 mt-0.5 ${tone}`}
                    >
                      {authorInit}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-deep-charcoal/90 leading-relaxed break-words">
                        <span className="font-headline font-bold mr-1.5 text-deep-charcoal">
                          {authorHandle}
                        </span>
                        <span>{comment.text}</span>
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </article>
  );

  return (
    <div className="h-[100dvh] overflow-hidden sm:h-auto sm:min-h-screen sm:overflow-visible overflow-x-clip bg-pure-white flex flex-col">
      {/* Minimal Clean Top Bar */}
      <header className="sticky top-0 z-30 shrink-0 bg-pure-white/95 backdrop-blur-sm border-b border-border-gray">
        <div className="max-w-5xl mx-auto px-3.5 sm:px-6 py-2 sm:py-3 flex items-center justify-between gap-2">
          <Link
            href="/"
            aria-label="Kembali ke Discover"
            title="Kembali ke Discover"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-border-gray bg-pure-white hover:bg-warm-cream text-deep-charcoal flex items-center justify-center transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-primary-indigo" />
          </Link>

          <ChallengeTimer secondsLeft={secondsLeft} />
        </div>
      </header>

      {/* Main Page Canvas: Card Deck (Stage 1 & 2) OR Camera (Stage 3) — fixed 1-screen on mobile */}
      <main className="flex-1 min-h-0 w-full max-w-5xl mx-auto px-3.5 sm:px-6 pt-2 pb-3 sm:py-8 flex flex-col items-center sm:justify-center gap-2 sm:gap-5">
        {showDeck ? (
          <CardDeckSwitcher
            resetKey={currentStep}
            questionCard={children}
            postCard={postDeckCard}
          />
        ) : (
          <section className="w-full max-w-2xl mx-auto flex-1 min-h-0 sm:flex-none flex flex-col gap-3 sm:gap-5 animate-question-in">
            {children}
          </section>
        )}
      </main>
    </div>
  );
}
