"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  ChevronsLeft,
  ExternalLink,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Send,
  Sparkles,
} from "lucide-react";
import type { ContentItem } from "@/lib/types";
import { InstagramEmbed } from "@/components/shared/InstagramEmbed";
import { ShinyStrokeGlow } from "@/components/shared/ShinyStrokeGlow";
import { useWaveTransition } from "@/components/shared/WaveTransitionProvider";
import { useLanguage } from "@/components/shared/LanguageProvider";
import {
  emitTutorialFeedSwiped,
  isTutorialOverlayActive,
} from "@/lib/tutorial-events";

interface FeedCardProps {
  item: ContentItem;
  index: number;
  isCommentsOpen?: boolean;
  energyBlocked?: boolean;
  onOutOfEnergy?: () => void;
  onOpenComments: (item: ContentItem) => void;
}

const HOLD_DELAY_MS = 220;
const TRIGGER_DRAG_PX = 128;
const TOUCH_TRIGGER_DRAG_PX = 96;
const MAX_DRAG_PX = 210;
const VIEW_DWELL_MS = 4500;
const BRIEF_HINT_DURATION_MS = 3200;

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}j`;
  const days = Math.floor(hours / 24);
  return `${days}h`;
}

export function FeedCard({
  item,
  index,
  isCommentsOpen = false,
  energyBlocked = false,
  onOutOfEnergy,
  onOpenComments,
}: FeedCardProps) {
  const { triggerWaveNavigate } = useWaveTransition();
  const { tr } = useLanguage();

  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Discrete states ONLY (zero React re-renders during drag pixels!)
  const [dragArmed, setDragArmed] = useState(false);
  const [isDragReady, setIsDragReady] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [suppressMenu, setSuppressMenu] = useState(false);

  // Brief left-arrow nudge after lingering on post + opening its comments
  const [viewedLongEnough, setViewedLongEnough] = useState(false);
  const [hasOpenedComments, setHasOpenedComments] = useState(false);
  const [showBriefHint, setShowBriefHint] = useState(false);

  const cardRootRef = useRef<HTMLDivElement>(null);
  const slidingCardRef = useRef<HTMLDivElement>(null);
  const badgeIconRef = useRef<HTMLSpanElement>(null);
  const hintAlreadyShownRef = useRef(false);
  const dwellTimerRef = useRef<number | null>(null);
  const hintShowTimerRef = useRef<number | null>(null);
  const hintHideTimerRef = useRef<number | null>(null);

  const pressDownRef = useRef(false);
  const pressButtonRef = useRef<number | null>(null);
  const isTouchPressRef = useRef(false);
  const startXRef = useRef(0);
  const touchStartYRef = useRef(0);
  const touchAxisRef = useRef<"none" | "horizontal" | "vertical">("none");
  const armedRef = useRef(false);
  const readyRef = useRef(false);
  const currentOffsetRef = useRef(0);
  const targetOffsetRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);
  const holdTimerRef = useRef<number | null>(null);

  const handle = item.creator_name.replace(/^@/, "");
  const initials = handle.slice(0, 2).toUpperCase();
  const commentCount = item.selected_comments?.length ?? 0;

  useEffect(() => {
    function applyGpuTransform(offsetPx: number, triggerPx = TRIGGER_DRAG_PX) {
      if (slidingCardRef.current) {
        slidingCardRef.current.style.transform =
          offsetPx > 0 ? `translate3d(-${offsetPx}px, 0, 0)` : "";
      }
      if (badgeIconRef.current) {
        const progress = Math.min(1, offsetPx / triggerPx);
        badgeIconRef.current.style.transform = `scale3d(${(0.88 + progress * 0.2).toFixed(3)}, ${(0.88 + progress * 0.2).toFixed(3)}, 1)`;
      }
    }

    function scheduleFrame(triggerPx = TRIGGER_DRAG_PX) {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        currentOffsetRef.current = targetOffsetRef.current;
        applyGpuTransform(currentOffsetRef.current, triggerPx);
      });
    }

    function clearHoldTimer() {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
    }

    function handleWindowMouseMove(e: MouseEvent) {
      if (!pressDownRef.current || isTouchPressRef.current) return;

      // Positive when dragging TO THE LEFT
      const rawDeltaLeft = startXRef.current - e.clientX;

      if (rawDeltaLeft > 14 && energyBlocked && !isTutorialOverlayActive()) {
        clearHoldTimer();
        pressDownRef.current = false;
        pressButtonRef.current = null;
        armedRef.current = false;
        readyRef.current = false;
        setDragArmed(false);
        setIsDragReady(false);
        targetOffsetRef.current = 0;
        currentOffsetRef.current = 0;
        applyGpuTransform(0, TRIGGER_DRAG_PX);
        onOutOfEnergy?.();
        return;
      }

      if (!armedRef.current && rawDeltaLeft > 14) {
        clearHoldTimer();
        armedRef.current = true;
        setDragArmed(true);
        if (pressButtonRef.current === 2) {
          setSuppressMenu(true);
        }
      }

      if (armedRef.current) {
        // Soft rubber-band resistance beyond trigger threshold
        let visualOffset = Math.max(0, rawDeltaLeft);
        if (visualOffset > TRIGGER_DRAG_PX) {
          const excess = visualOffset - TRIGGER_DRAG_PX;
          visualOffset = Math.min(MAX_DRAG_PX, TRIGGER_DRAG_PX + excess * 0.42);
        }

        targetOffsetRef.current = visualOffset;
        scheduleFrame(TRIGGER_DRAG_PX);

        // Only trigger React state once when crossing the Gray -> Yellow threshold
        const nextReady = visualOffset >= TRIGGER_DRAG_PX;
        if (nextReady !== readyRef.current) {
          readyRef.current = nextReady;
          setIsDragReady(nextReady);
        }
      }
    }

    function handleWindowMouseUp(e: MouseEvent) {
      if (!pressDownRef.current || isTouchPressRef.current) return;
      if (
        pressButtonRef.current !== null &&
        e.button !== pressButtonRef.current &&
        e.buttons !== 0
      ) {
        return;
      }

      clearHoldTimer();
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }

      const usedButton = pressButtonRef.current;
      pressDownRef.current = false;
      pressButtonRef.current = null;

      const wasArmed = armedRef.current;
      const reachedReady = readyRef.current;

      armedRef.current = false;
      readyRef.current = false;

      if (wasArmed && reachedReady) {
        setLaunching(true);
        setDragArmed(false);
        targetOffsetRef.current = MAX_DRAG_PX;
        currentOffsetRef.current = MAX_DRAG_PX;
        applyGpuTransform(MAX_DRAG_PX, TRIGGER_DRAG_PX);
        if (isTutorialOverlayActive()) {
          emitTutorialFeedSwiped(item.id);
          triggerWaveNavigate(`/challenge/${item.id}?tutorial=1`);
        } else {
          triggerWaveNavigate(`/challenge/${item.id}`);
        }
      } else {
        setDragArmed(false);
        setIsDragReady(false);
        targetOffsetRef.current = 0;
        currentOffsetRef.current = 0;
        applyGpuTransform(0, TRIGGER_DRAG_PX);
      }

      if (wasArmed && usedButton === 2) {
        window.setTimeout(() => setSuppressMenu(false), 120);
      }
    }

    function handleWindowTouchMove(e: TouchEvent) {
      if (!pressDownRef.current || !isTouchPressRef.current) return;
      if (e.touches.length !== 1) return;

      const touch = e.touches[0];
      const rawDeltaLeft = startXRef.current - touch.clientX;
      const absDy = Math.abs(touch.clientY - touchStartYRef.current);

      if (!armedRef.current) {
        // Prioritize native vertical feed scrolling on mobile
        if (absDy > 8 && absDy >= Math.abs(rawDeltaLeft)) {
          clearHoldTimer();
          touchAxisRef.current = "vertical";
          pressDownRef.current = false;
          isTouchPressRef.current = false;
          return;
        }

        // Deliberate horizontal left swipe arms immediately (or triggers Out of Energy notice)
        if (rawDeltaLeft > 16 && rawDeltaLeft > absDy * 1.35) {
          clearHoldTimer();
          if (energyBlocked && !isTutorialOverlayActive()) {
            if (e.cancelable) {
              e.preventDefault();
            }
            touchAxisRef.current = "none";
            pressDownRef.current = false;
            isTouchPressRef.current = false;
            armedRef.current = false;
            readyRef.current = false;
            setDragArmed(false);
            setIsDragReady(false);
            targetOffsetRef.current = 0;
            currentOffsetRef.current = 0;
            applyGpuTransform(0, TOUCH_TRIGGER_DRAG_PX);
            onOutOfEnergy?.();
            return;
          }
          touchAxisRef.current = "horizontal";
          armedRef.current = true;
          setDragArmed(true);
          setMenuOpen(false);
        }
      }

      if (armedRef.current) {
        if (e.cancelable) {
          e.preventDefault();
        }

        let visualOffset = Math.max(0, rawDeltaLeft);
        if (visualOffset > TOUCH_TRIGGER_DRAG_PX) {
          const excess = visualOffset - TOUCH_TRIGGER_DRAG_PX;
          visualOffset = Math.min(
            MAX_DRAG_PX,
            TOUCH_TRIGGER_DRAG_PX + excess * 0.42
          );
        }

        targetOffsetRef.current = visualOffset;
        scheduleFrame(TOUCH_TRIGGER_DRAG_PX);

        const nextReady = visualOffset >= TOUCH_TRIGGER_DRAG_PX;
        if (nextReady !== readyRef.current) {
          readyRef.current = nextReady;
          setIsDragReady(nextReady);
        }
      }
    }

    function handleWindowTouchEnd(e: TouchEvent) {
      if (!pressDownRef.current || !isTouchPressRef.current) return;

      clearHoldTimer();
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }

      const isCancelled = e.type === "touchcancel";
      pressDownRef.current = false;
      isTouchPressRef.current = false;
      touchAxisRef.current = "none";

      const wasArmed = armedRef.current;
      const reachedReady = readyRef.current;

      armedRef.current = false;
      readyRef.current = false;

      if (!isCancelled && wasArmed && reachedReady) {
        setLaunching(true);
        setDragArmed(false);
        targetOffsetRef.current = MAX_DRAG_PX;
        currentOffsetRef.current = MAX_DRAG_PX;
        applyGpuTransform(MAX_DRAG_PX, TOUCH_TRIGGER_DRAG_PX);
        if (isTutorialOverlayActive()) {
          emitTutorialFeedSwiped(item.id);
          triggerWaveNavigate(`/challenge/${item.id}?tutorial=1`);
        } else {
          triggerWaveNavigate(`/challenge/${item.id}`);
        }
      } else {
        setDragArmed(false);
        setIsDragReady(false);
        targetOffsetRef.current = 0;
        currentOffsetRef.current = 0;
        applyGpuTransform(0, TOUCH_TRIGGER_DRAG_PX);
      }
    }

    window.addEventListener("mousemove", handleWindowMouseMove, { passive: true });
    window.addEventListener("mouseup", handleWindowMouseUp);
    window.addEventListener("touchmove", handleWindowTouchMove, { passive: false });
    window.addEventListener("touchend", handleWindowTouchEnd);
    window.addEventListener("touchcancel", handleWindowTouchEnd);
    return () => {
      clearHoldTimer();
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
      window.removeEventListener("mousemove", handleWindowMouseMove);
      window.removeEventListener("mouseup", handleWindowMouseUp);
      window.removeEventListener("touchmove", handleWindowTouchMove);
      window.removeEventListener("touchend", handleWindowTouchEnd);
      window.removeEventListener("touchcancel", handleWindowTouchEnd);
    };
  }, [item.id, triggerWaveNavigate, energyBlocked, onOutOfEnergy]);

  function handleCardTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    if (launching) return;
    if (e.touches.length !== 1) return;

    const target = e.target as HTMLElement | null;
    if (target?.closest("button, a, input, textarea")) {
      return;
    }

    const touch = e.touches[0];
    pressDownRef.current = true;
    isTouchPressRef.current = true;
    pressButtonRef.current = null;
    startXRef.current = touch.clientX;
    touchStartYRef.current = touch.clientY;
    touchAxisRef.current = "none";
    armedRef.current = false;
    readyRef.current = false;
    targetOffsetRef.current = 0;
    currentOffsetRef.current = 0;

    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
    }

    if (!(energyBlocked && !isTutorialOverlayActive())) {
      holdTimerRef.current = window.setTimeout(() => {
        if (
          !pressDownRef.current ||
          !isTouchPressRef.current ||
          touchAxisRef.current === "vertical"
        ) {
          return;
        }
        touchAxisRef.current = "horizontal";
        armedRef.current = true;
        setDragArmed(true);
        setMenuOpen(false);
      }, HOLD_DELAY_MS);
    }
  }

  function handleCardMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    if (launching) return;
    if (e.button !== 0 && e.button !== 2) return;

    if (e.button === 0) {
      const target = e.target as HTMLElement | null;
      if (target?.closest("button, a, input, textarea")) {
        return;
      }
    }

    pressDownRef.current = true;
    isTouchPressRef.current = false;
    pressButtonRef.current = e.button;
    startXRef.current = e.clientX;
    armedRef.current = false;
    readyRef.current = false;
    targetOffsetRef.current = 0;
    currentOffsetRef.current = 0;
    setSuppressMenu(false);

    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
    }

    if (!(energyBlocked && !isTutorialOverlayActive())) {
      holdTimerRef.current = window.setTimeout(() => {
        if (!pressDownRef.current) return;
        armedRef.current = true;
        setDragArmed(true);
        if (pressButtonRef.current === 2) {
          setSuppressMenu(true);
        }
        setMenuOpen(false);
      }, HOLD_DELAY_MS);
    }
  }

  function handleCardContextMenu(e: React.MouseEvent<HTMLDivElement>) {
    if (suppressMenu || dragArmed || launching) {
      e.preventDefault();
    }
  }

  // Track dwell time while this post is visible in the viewport (or while reading its comments)
  useEffect(() => {
    if (viewedLongEnough) return;
    const node = cardRootRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = Boolean(entries[0]?.isIntersecting);
        if (visible) {
          if (dwellTimerRef.current === null) {
            dwellTimerRef.current = window.setTimeout(() => {
              setViewedLongEnough(true);
              dwellTimerRef.current = null;
            }, VIEW_DWELL_MS);
          }
        } else if (!isCommentsOpen && dwellTimerRef.current !== null) {
          window.clearTimeout(dwellTimerRef.current);
          dwellTimerRef.current = null;
        }
      },
      { threshold: 0.45 }
    );

    observer.observe(node);
    return () => {
      observer.disconnect();
      if (dwellTimerRef.current !== null) {
        window.clearTimeout(dwellTimerRef.current);
        dwellTimerRef.current = null;
      }
    };
  }, [viewedLongEnough, isCommentsOpen]);

  // Cleanup timers on unmount only
  useEffect(() => {
    return () => {
      if (hintShowTimerRef.current !== null) {
        window.clearTimeout(hintShowTimerRef.current);
      }
      if (hintHideTimerRef.current !== null) {
        window.clearTimeout(hintHideTimerRef.current);
      }
    };
  }, []);

  // Show the brief left-arrow hint once: after user lingered on the post AND opened comments (once comments close)
  useEffect(() => {
    if (
      hintAlreadyShownRef.current ||
      !viewedLongEnough ||
      !hasOpenedComments ||
      isCommentsOpen ||
      dragArmed ||
      launching
    ) {
      return;
    }

    hintShowTimerRef.current = window.setTimeout(() => {
      hintShowTimerRef.current = null;
      if (hintAlreadyShownRef.current) return;
      hintAlreadyShownRef.current = true;
      setShowBriefHint(true);
      hintHideTimerRef.current = window.setTimeout(() => {
        hintHideTimerRef.current = null;
        setShowBriefHint(false);
      }, BRIEF_HINT_DURATION_MS);
    }, 320);

    return () => {
      if (hintShowTimerRef.current !== null) {
        window.clearTimeout(hintShowTimerRef.current);
        hintShowTimerRef.current = null;
      }
    };
  }, [viewedLongEnough, hasOpenedComments, isCommentsOpen, dragArmed, launching]);

  function handleOpenCommentsClick() {
    setHasOpenedComments(true);
    onOpenComments(item);
  }

  function handleLike() {
    setLiked((prev) => !prev);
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
    <div
      ref={cardRootRef}
      className="relative"
      onMouseDown={handleCardMouseDown}
      onTouchStart={handleCardTouchStart}
      onContextMenu={handleCardContextMenu}
    >
      {/* Revealed Stationary Backplate on the RIGHT (Gray -> Soft Yellow as user drags card LEFT) */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 rounded-[16px] sm:rounded-[20px] flex items-center justify-end pr-4 sm:pr-6 transition-colors duration-300 ease-out ${
          isDragReady || launching
            ? "bg-soft-yellow text-deep-charcoal"
            : "bg-[#E6E7EE] text-muted-ink"
        }`}
        style={{
          opacity: dragArmed || launching ? 1 : 0,
          transitionProperty: "background-color, color, opacity",
        }}
      >
        <div className="flex flex-col items-center gap-2 text-center w-[112px]">
          <span
            ref={badgeIconRef}
            className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors duration-300 will-change-transform ${
              isDragReady || launching
                ? "bg-deep-charcoal/15 text-deep-charcoal"
                : "bg-pure-white/85 text-muted-ink"
            }`}
          >
            {isDragReady || launching ? (
              <Check className="w-5 h-5" strokeWidth={2.8} />
            ) : (
              <ChevronsLeft className="w-5 h-5" strokeWidth={2.2} />
            )}
          </span>

          <span className="font-headline font-extrabold text-xs leading-tight">
            {launching
              ? "Memulai..."
              : isDragReady
              ? "Lepaskan!"
              : "Geser ke kiri"}
          </span>
        </div>
      </div>

      {/* Sliding Whole Card Wrapper (promotes to GPU layer ONLY while dragging/launching -> zero scroll flicker!) */}
      <div
        ref={slidingCardRef}
        className={`relative z-10 ${
          dragArmed || launching
            ? "will-change-transform cursor-grabbing select-none"
            : "transition-transform duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
        }`}
      >
        {/* Steady Faint LEFT Direction Arrow beside the left edge of the card (shown during drag OR briefly after viewing + opening comments) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none hidden sm:flex absolute -left-14 top-1/2 -translate-y-1/2 z-30 items-center justify-center transition-all duration-500 ease-out ${
            (dragArmed && !launching) || showBriefHint
              ? "opacity-65 translate-x-0"
              : "opacity-0 translate-x-2"
          }`}
        >
          <div
            className={`scrolio-arrow-glide flex items-center justify-center w-10 h-10 rounded-full border transition-colors duration-300 ${
              isDragReady
                ? "bg-soft-yellow/40 border-soft-yellow text-deep-charcoal"
                : "bg-primary-indigo/10 border-primary-indigo/25 text-primary-indigo"
            }`}
          >
            <ChevronsLeft className="w-5 h-5" strokeWidth={2.4} />
          </div>
        </div>

        {/* Continuous Smooth 360° GPU Rotating Purple Conic-Gradient Stroke Glow behind the sliding card */}
        <ShinyStrokeGlow
          active={dragArmed || launching}
          ready={isDragReady || launching}
        />

        {/* Foreground Post Card (completely uncropped!) */}
        <article
          data-tour={index === 0 ? "challenge-cta" : undefined}
          className="relative z-10 bg-pure-white border border-border-gray rounded-[16px] sm:rounded-[20px] shadow-card overflow-hidden flex flex-col"
        >
          {/* Transparent Drag Shield over iframe while dragArmed so mousemove never drops */}
          {(dragArmed || launching) && (
            <div
              className="absolute inset-0 z-40 cursor-grabbing"
              onContextMenu={(e) => e.preventDefault()}
            />
          )}

          {/* Minimal Instagram-style Header */}
          <header className="relative flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4 sm:py-3">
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
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    if (energyBlocked && !isTutorialOverlayActive()) {
                      onOutOfEnergy?.();
                      return;
                    }
                    triggerWaveNavigate(`/challenge/${item.id}`);
                  }}
                  className="flex items-center gap-2 px-3 py-2 rounded-[10px] text-xs font-semibold text-primary-indigo hover:bg-primary-soft transition-colors text-left"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Mulai Challenge</span>
                </button>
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
            suppressContextMenu={suppressMenu || dragArmed}
          />

          {/* Instagram-style Internal Action Icons + Title Only */}
          <div className="px-3 pt-2.5 pb-3.5 sm:px-4 sm:pt-3 sm:pb-4 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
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

                <button
                  type="button"
                  data-tour-practice="open-content"
                  onClick={handleOpenCommentsClick}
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
                      {tr("Disalin", "Copied")}
                    </span>
                  )}
                </button>
              </div>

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
                  className={`w-[22px] h-[22px] ${
                    saved ? "fill-primary-indigo" : ""
                  }`}
                  strokeWidth={2}
                />
              </button>
            </div>

            {/* Title Only */}
            <p className="text-sm text-deep-charcoal leading-snug pt-0.5">
              <span className="font-headline font-bold mr-1.5">{handle}</span>
              <span className="font-medium">{item.title}</span>
            </p>

            {/* Clean Instagram-style link to open in-app Admin-curated comments */}
            {commentCount > 0 && (
              <button
                type="button"
                onClick={handleOpenCommentsClick}
                className="text-xs font-medium text-muted-ink hover:text-deep-charcoal text-left w-fit transition-colors"
              >
                {tr(
                  `Lihat ${commentCount} komentar`,
                  `View ${commentCount} ${commentCount === 1 ? "comment" : "comments"}`
                )}
              </button>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
