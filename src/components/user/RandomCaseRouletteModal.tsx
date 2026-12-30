"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Instagram,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
} from "lucide-react";
import { soundManager } from "@/lib/sound";
import { useWaveTransition } from "@/components/shared/WaveTransitionProvider";
import { useLanguage } from "@/components/shared/LanguageProvider";

interface RandomCasePost {
  id: string;
  title: string;
  creator_name: string;
  thumbnail_url: string;
  instagram_url: string;
  difficulty: string;
  context: string;
  xp_reward: number;
  category_name: string;
}

interface RandomCaseRouletteModalProps {
  open: boolean;
  onClose: () => void;
  isOutOfEnergy?: boolean;
  activeChallengeContentId?: string | null;
  onOutOfEnergy?: () => void;
}

type RoulettePhase = "looping" | "rolling" | "found" | "empty";

const PLACEHOLDER_CARDS = [0, 1, 2, 3, 4, 5, 6, 7];

function GrayFeedPlaceholderCard({ index }: { index: number }) {
  // Slight subtle variation so rolling gray cards feel genuinely like distinct posts
  const titleWidths = ["w-24", "w-28", "w-20", "w-32"];
  const captionWidths = ["w-full", "w-4/5", "w-11/12", "w-3/4"];
  const tw = titleWidths[index % titleWidths.length];
  const cw = captionWidths[index % captionWidths.length];

  return (
    <div className="shrink-0 w-[184px] sm:w-[204px] rounded-[20px] border border-border-gray bg-pure-white p-3 shadow-xs flex flex-col gap-2.5 select-none">
      {/* Header row */}
      <div className="flex items-center gap-2">
        <span className="w-7 h-7 rounded-full bg-light-gray border border-border-gray/70 shrink-0" />
        <div className="flex flex-col gap-1 flex-1 min-w-0">
          <span className={`h-2.5 rounded-full bg-border-gray/90 ${tw}`} />
          <span className="h-2 w-12 rounded-full bg-light-gray" />
        </div>
      </div>

      {/* Gray square media box */}
      <div className="w-full aspect-square rounded-[14px] bg-light-gray border border-border-gray/60 flex items-center justify-center">
        <div className="w-10 h-10 rounded-full bg-border-gray/60" />
      </div>

      {/* Action dots */}
      <div className="flex items-center justify-between pt-0.5">
        <div className="flex items-center gap-1.5">
          <span className="w-4 h-4 rounded-full bg-light-gray" />
          <span className="w-4 h-4 rounded-full bg-light-gray" />
          <span className="w-4 h-4 rounded-full bg-light-gray" />
        </div>
        <span className="w-4 h-4 rounded-sm bg-light-gray" />
      </div>

      {/* Caption skeleton lines */}
      <div className="flex flex-col gap-1.5">
        <span className={`h-2 rounded-full bg-border-gray/80 ${cw}`} />
        <span className="h-2 w-2/3 rounded-full bg-light-gray" />
      </div>
    </div>
  );
}

export function RandomCaseRouletteModal({
  open,
  onClose,
  isOutOfEnergy = false,
  activeChallengeContentId = null,
  onOutOfEnergy,
}: RandomCaseRouletteModalProps) {
  const { triggerWaveNavigate } = useWaveTransition();
  const { tr } = useLanguage();
  const [phase, setPhase] = useState<RoulettePhase>("looping");
  const [selectedPost, setSelectedPost] = useState<RandomCasePost | null>(null);
  const [resolvedPreviewImg, setResolvedPreviewImg] = useState<string | null>(
    null
  );
  const [previewImgFailed, setPreviewImgFailed] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const lastPostIdRef = useRef<string>("");
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    if (!open) {
      clearTimers();
      return;
    }
    setPhase("looping");
    setSelectedPost(null);
    setResolvedPreviewImg(null);
    setPreviewImgFailed(false);
    setErrorMsg(null);
  }, [open, clearTimers]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const handleStartRoll = useCallback(async () => {
    if (phase === "rolling") return;
    clearTimers();
    soundManager.unlockFromGesture();
    soundManager.play("buttonTap");

    setPhase("rolling");
    setErrorMsg(null);

    const rollStartMs = Date.now();
    const excludeParam = lastPostIdRef.current
      ? `?exclude=${encodeURIComponent(lastPostIdRef.current)}`
      : "";

    try {
      const res = await fetch(`/api/contents/random${excludeParam}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setErrorMsg(
          errData?.error || "Belum ada studi kasus yang dipublikasikan."
        );
        setPhase("empty");
        return;
      }

      const post = (await res.json()) as RandomCasePost;

      // Prefetch real Instagram preview image during the roulette spin so it appears instantly on reveal
      let prefetchedImg: string | null = post.thumbnail_url || null;
      if (!prefetchedImg && post.instagram_url) {
        try {
          const mediaRes = await fetch(
            `/api/instagram-media?url=${encodeURIComponent(post.instagram_url)}`
          );
          if (mediaRes.ok) {
            const mediaData = await mediaRes.json();
            const firstImg = mediaData?.slides?.[0]?.imageUrl;
            if (typeof firstImg === "string" && firstImg.startsWith("https://")) {
              prefetchedImg = firstImg;
            }
          }
        } catch {
          // Non-fatal: fallback card still renders cleanly
        }
      }

      // Ensure satisfying fast roulette spin lasts at least 1350ms before landing
      const elapsed = Date.now() - rollStartMs;
      const waitMs = Math.max(0, 1350 - elapsed);

      const t = window.setTimeout(() => {
        lastPostIdRef.current = post.id;
        setSelectedPost(post);
        setResolvedPreviewImg(prefetchedImg);
        setPreviewImgFailed(false);
        setPhase("found");
        soundManager.play("stageComplete");
      }, waitMs);
      timersRef.current.push(t);
    } catch {
      setErrorMsg("Gagal memuat studi kasus acak. Coba lagi.");
      setPhase("empty");
    }
  }, [phase, clearTimers]);

  // Keyboard shortcuts: Escape = Back, Enter = Start (when looping) or Mulai Tantangan (when found)
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "Enter") {
        if (phase === "looping") {
          e.preventDefault();
          void handleStartRoll();
        } else if (phase === "found" && selectedPost) {
          e.preventDefault();
          if (isOutOfEnergy && activeChallengeContentId !== selectedPost.id) {
            onClose();
            onOutOfEnergy?.();
            return;
          }
          soundManager.play("challengeStart");
          onClose();
          triggerWaveNavigate(`/challenge/${selectedPost.id}`);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    open,
    phase,
    selectedPost,
    onClose,
    handleStartRoll,
    triggerWaveNavigate,
    isOutOfEnergy,
    activeChallengeContentId,
    onOutOfEnergy,
  ]);

  if (!open) return null;

  function handleStartChallenge() {
    if (!selectedPost) return;
    if (isOutOfEnergy && activeChallengeContentId !== selectedPost.id) {
      onClose();
      onOutOfEnergy?.();
      return;
    }
    soundManager.unlockFromGesture();
    soundManager.play("challengeStart");
    onClose();
    triggerWaveNavigate(`/challenge/${selectedPost.id}`);
  }

  function handleResetRoll() {
    soundManager.play("buttonTap");
    setSelectedPost(null);
    setResolvedPreviewImg(null);
    setPreviewImgFailed(false);
    setPhase("looping");
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cari Kasus Acak"
      className="fixed inset-0 z-50 bg-pure-white flex flex-col"
    >
      {/* Top Bar with Back Button */}
      <header className="w-full max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            soundManager.play("buttonTap");
            onClose();
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] border border-border-gray bg-pure-white hover:bg-warm-cream text-xs font-headline font-bold text-deep-charcoal transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="inline-flex items-center gap-2">
          <span className="w-7 h-7 rounded-full bg-primary-soft text-primary-indigo flex items-center justify-center">
            <Shuffle className="w-3.5 h-3.5" />
          </span>
          <span className="font-headline font-extrabold text-base text-deep-charcoal">
            {tr("Cari Kasus", "Find a Case")}
          </span>
        </div>

        {/* Balancing spacer so title stays dead-center */}
        <div className="w-[78px]" aria-hidden="true" />
      </header>

      {/* Main Centered Roulette Stage */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 pb-10 gap-8 overflow-hidden">
        {/* PHASE 1 & 2: Right-to-Left Looping Gray Feeds */}
        {(phase === "looping" || phase === "rolling") && (
          <div className="w-full max-w-[780px] flex flex-col items-center gap-8">
            {/* Horizontal Marquee Viewport */}
            <div className="relative w-full overflow-hidden py-5">
              {/* Soft Left & Right Edge Fade Masks */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-24 z-10 bg-gradient-to-r from-pure-white to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-24 z-10 bg-gradient-to-l from-pure-white to-transparent"
              />

              {/* Center Target Selection Frame */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-[198px] sm:w-[218px] h-[306px] sm:h-[326px] rounded-[24px] border-2 transition-all duration-300 ${
                  phase === "rolling"
                    ? "border-primary-indigo shadow-[0_0_28px_rgba(98,88,217,0.28)] scale-[1.03]"
                    : "border-primary-indigo/40 border-dashed"
                }`}
              >
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 w-5 h-5 rotate-45 rounded-[4px] bg-primary-indigo border-2 border-pure-white shadow-xs" />
              </div>

              {/* Seamless 2x Track Rolling Right -> Left */}
              <div
                className={`flex items-center gap-4 w-max ${
                  phase === "rolling"
                    ? "animate-feed-marquee-rtl-fast"
                    : "animate-feed-marquee-rtl"
                }`}
              >
                {[...PLACEHOLDER_CARDS, ...PLACEHOLDER_CARDS].map(
                  (cardIdx, i) => (
                    <GrayFeedPlaceholderCard key={i} index={cardIdx} />
                  )
                )}
              </div>
            </div>

            {/* Start Button */}
            <div className="flex flex-col items-center gap-2.5">
              <button
                type="button"
                disabled={phase === "rolling"}
                onClick={() => void handleStartRoll()}
                className="min-w-[200px] py-4 px-8 rounded-[18px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-base border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft inline-flex items-center justify-center gap-2.5 transition-all disabled:opacity-75 disabled:cursor-wait"
              >
                <Play className="w-5 h-5 fill-pure-white" />
                <span>
                  {phase === "rolling"
                    ? tr("Mengacak...", "Rolling...")
                    : "Start"}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* PHASE 3: Randomly Picked Feed Revealed */}
        {phase === "found" && selectedPost && (
          <div className="w-full max-w-[400px] flex flex-col items-center gap-5 animate-reward-pop">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-soft text-primary-indigo font-mono text-[11px] font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              {tr("Kasus Ditemukan!", "Case Found!")}
            </span>

            {/* Revealed Real Post Card */}
            <article className="w-full rounded-[24px] border-2 border-primary-indigo/40 bg-pure-white shadow-soft overflow-hidden flex flex-col">
              {/* Post Header */}
              <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-border-gray/80">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-primary-soft text-primary-indigo font-headline font-extrabold text-xs flex items-center justify-center shrink-0">
                    {selectedPost.creator_name
                      .replace(/^@/, "")
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="font-headline font-bold text-xs text-deep-charcoal truncate">
                      {selectedPost.creator_name}
                    </p>
                    <p className="text-[10px] text-muted-ink truncate">
                      {selectedPost.category_name}
                    </p>
                  </div>
                </div>
              </div>

              {/* Post Media / Preview (Real Instagram preview image prefetched during spin) */}
              {resolvedPreviewImg && !previewImgFailed ? (
                <div className="relative w-full aspect-[4/3] bg-light-gray overflow-hidden">
                  <img
                    src={resolvedPreviewImg}
                    alt={selectedPost.title}
                    referrerPolicy="no-referrer"
                    onError={() => setPreviewImgFailed(true)}
                    className="w-full h-full object-cover block"
                  />
                  {selectedPost.instagram_url.includes("/reel/") && (
                    <span className="pointer-events-none absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-deep-charcoal/75 text-pure-white font-headline font-bold text-[10px]">
                      <Play className="w-2.5 h-2.5 fill-pure-white" />
                      <span>Reel</span>
                    </span>
                  )}
                </div>
              ) : (
                <div className="w-full aspect-[4/3] bg-warm-cream/70 flex flex-col items-center justify-center gap-2.5 p-6 text-center">
                  <span className="w-12 h-12 rounded-[16px] bg-pure-white border border-border-gray text-primary-indigo flex items-center justify-center shadow-xs">
                    <Instagram className="w-6 h-6" />
                  </span>
                  <p className="font-headline font-extrabold text-base text-deep-charcoal line-clamp-2">
                    {selectedPost.title}
                  </p>
                </div>
              )}

              {/* Post Title & Context */}
              <div className="p-4 flex flex-col gap-1.5">
                <h2 className="font-headline font-extrabold text-base text-deep-charcoal leading-snug">
                  {selectedPost.title}
                </h2>
                {selectedPost.context && (
                  <p className="text-xs text-muted-ink leading-relaxed line-clamp-2">
                    {selectedPost.context}
                  </p>
                )}
              </div>
            </article>

            {/* Action Buttons */}
            <div className="w-full flex flex-col sm:flex-row items-center gap-2.5">
              <button
                type="button"
                onClick={handleStartChallenge}
                className="w-full sm:flex-1 py-3.5 px-5 rounded-[16px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-sm border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft inline-flex items-center justify-center gap-2 transition-all"
              >
                <span>{tr("Mulai Tantangan", "Start Challenge")}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleResetRoll}
                className="w-full sm:w-auto py-3.5 px-4 rounded-[16px] border-2 border-border-gray bg-pure-white hover:bg-warm-cream text-deep-charcoal font-headline font-bold text-sm inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <RotateCcw className="w-4 h-4 text-primary-indigo" />
                <span>{tr("Acak Lagi", "Roll Again")}</span>
              </button>
            </div>
          </div>
        )}

        {/* EMPTY / ERROR STATE */}
        {phase === "empty" && (
          <div className="w-full max-w-sm rounded-[22px] border border-border-gray bg-warm-cream/60 p-6 flex flex-col items-center text-center gap-4">
            <p className="font-headline font-bold text-sm text-deep-charcoal">
              {errorMsg ||
                tr(
                  "Belum ada studi kasus yang dipublikasikan.",
                  "No published case studies yet."
                )}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-[12px] bg-primary-indigo text-pure-white font-headline font-bold text-xs"
            >
              {tr("Kembali ke Discover", "Back to Discover")}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
