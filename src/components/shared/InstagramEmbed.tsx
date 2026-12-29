"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Instagram,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import { parseInstagramUrl } from "@/lib/instagram";
import { JupiLoader } from "@/components/shared/JupiLoader";

interface MobileMediaSlide {
  imageUrl: string;
  videoUrl: string | null;
}

interface MobileMediaCacheEntry {
  ok: boolean;
  slides: MobileMediaSlide[];
}

// Client-side memory cache so mobile feed scrolling & navigation render media instantaneously
const clientMobileMediaCache = new Map<string, MobileMediaCacheEntry>();

interface InstagramEmbedProps {
  url: string;
  thumbnailUrl?: string;
  title?: string;
  compact?: boolean;
  eager?: boolean;
  suppressContextMenu?: boolean;
}

interface FloatingPopoverPos {
  x: number;
  y: number;
}

/**
 * Clean media-only Instagram Embed with:
 * - Accurate footer trim so "View more on Instagram" & native IG icons never peek through
 * - Bidirectional IntersectionObserver: mounts iframe near viewport & unmounts far-offscreen
 *   top/bottom iframes (preserving exact height) to keep scrolling fast and lightweight
 * - Subtle dark left/right hover gradients so Instagram carousel arrows stand out clearly
 * - Center click shield: left-clicking the media opens a floating "View on Instagram" button
 *   next to the pointer instead of abruptly navigating to Instagram
 */
export function InstagramEmbed({
  url,
  thumbnailUrl,
  title,
  compact = false,
  eager = false,
  suppressContextMenu = false,
}: InstagramEmbedProps) {
  const parsed = parseInstagramUrl(url);
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const [inView, setInView] = useState<boolean>(eager);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [containerWidth, setContainerWidth] = useState<number>(0);
  const [viewportChecked, setViewportChecked] = useState<boolean>(false);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(false);
  const [mobileMedia, setMobileMedia] = useState<MobileMediaCacheEntry | null>(
    null
  );
  const [mobileMediaLoading, setMobileMediaLoading] = useState<boolean>(false);
  const [activeSlideIdx, setActiveSlideIdx] = useState<number>(0);
  const [videoMuted, setVideoMuted] = useState<boolean>(true);
  const [measuredTotalHeight, setMeasuredTotalHeight] = useState<number | null>(
    null
  );
  const [popover, setPopover] = useState<FloatingPopoverPos | null>(null);

  // Official Instagram uncaptioned `/embed/` chrome dimensions:
  // Top IG creator header = 54px.
  // Bottom IG footer ("View more on Instagram" + IG action row + likes + "Add a comment...") = ~174px on posts, ~156px on reels.
  const TOP_HEADER_PX = 54;
  const BOTTOM_FOOTER_PX = parsed.type === "reel" ? 156 : 174;

  // Detect mobile viewport (< 1024px) so desktop (>= lg) stays 100% untouched on official iframe embed
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) {
      setViewportChecked(true);
      return;
    }
    const mq = window.matchMedia("(max-width: 1023px)");
    const sync = () => {
      setIsMobileViewport(mq.matches);
      setViewportChecked(true);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    setIframeLoaded(false);
    setMeasuredTotalHeight(null);
    setPopover(null);
    setActiveSlideIdx(0);
    setVideoMuted(true);
    setMobileMedia(null);
  }, [url]);

  // Track container width cleanly for desktop/fallback embed sizing
  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    function updateWidth() {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.clientWidth);
      }
    }

    updateWidth();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateWidth);
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  // Latch inView once near viewport (never unmount/reload on scroll -> eliminates scroll blinking!)
  useEffect(() => {
    if (inView) return;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "900px 0px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [inView]);

  // Mobile-only native media loader: eliminates Chrome DevTools / mobile cross-origin OOPIF 62% shrink & scroll flicker
  useEffect(() => {
    if (
      !isMobileViewport ||
      !inView ||
      thumbnailUrl ||
      !parsed.valid ||
      !parsed.canonicalUrl
    ) {
      return;
    }

    const cacheKey = parsed.canonicalUrl;
    const cached = clientMobileMediaCache.get(cacheKey);
    if (cached) {
      setMobileMedia(cached);
      setMobileMediaLoading(false);
      return;
    }

    let cancelled = false;
    setMobileMediaLoading(true);

    fetch(`/api/instagram-media?url=${encodeURIComponent(cacheKey)}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const entry: MobileMediaCacheEntry = {
          ok: Boolean(data?.ok && Array.isArray(data?.slides) && data.slides.length > 0),
          slides: Array.isArray(data?.slides) ? data.slides : [],
        };
        clientMobileMediaCache.set(cacheKey, entry);
        setMobileMedia(entry);
      })
      .catch(() => {
        if (cancelled) return;
        setMobileMedia({ ok: false, slides: [] });
      })
      .finally(() => {
        if (!cancelled) setMobileMediaLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isMobileViewport, inView, thumbnailUrl, parsed.valid, parsed.canonicalUrl]);

  // Listen for Instagram's official MEASURE postMessage for exact uncropped media aspect ratio
  useEffect(() => {
    if (!inView || thumbnailUrl) return;

    function handleMessage(event: MessageEvent) {
      if (
        !event.origin.includes("instagram.com") ||
        !iframeRef.current ||
        event.source !== iframeRef.current.contentWindow
      ) {
        return;
      }

      try {
        const data =
          typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (data?.type === "MEASURE" && typeof data?.details?.height === "number") {
          const h = Math.round(data.details.height);
          if (h > 260 && h < 1800) {
            setMeasuredTotalHeight(h);
            setIframeLoaded(true);
          }
        } else if (data?.type === "MOUNTED") {
          setIframeLoaded(true);
        }
      } catch {
        // Ignore non-JSON messages
      }
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [inView, thumbnailUrl]);

  // Dismiss floating "View on Instagram" popover on Escape or outside click
  useEffect(() => {
    if (!popover) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setPopover(null);
    }
    function onDocClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setPopover(null);
      }
    }
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDocClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDocClick);
    };
  }, [popover]);

  function handleMediaRightClick(e: React.MouseEvent<HTMLDivElement>) {
    e.preventDefault();
    if (suppressContextMenu) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const rawX = e.clientX - rect.left;
    const rawY = e.clientY - rect.top;

    // Clamp popover position nicely inside the media frame so it never clips outside
    const POPOVER_W = 178;
    const POPOVER_H = 40;
    const clampedX = Math.min(
      Math.max(12, rawX + 10),
      Math.max(12, rect.width - POPOVER_W - 12)
    );
    const clampedY = Math.min(
      Math.max(12, rawY - POPOVER_H / 2),
      Math.max(12, rect.height - POPOVER_H - 12)
    );

    setPopover({ x: clampedX, y: clampedY });
  }

  if (!parsed.valid || !parsed.embedIframeUrl || !parsed.canonicalUrl) {
    return (
      <div className="w-full aspect-square bg-light-gray flex flex-col items-center justify-center gap-2 text-subtle-ink">
        <Instagram className="w-7 h-7" />
        <span className="text-xs font-medium">URL Instagram tidak valid</span>
      </div>
    );
  }

  // Mobile-only native full-bleed renderer (100% edge-to-edge, zero OOPIF shrink, zero scroll blink!)
  const useMobileNativeRenderer =
    isMobileViewport &&
    !thumbnailUrl &&
    (mobileMediaLoading || mobileMedia === null || mobileMedia.ok);

  if (useMobileNativeRenderer) {
    const slides = mobileMedia?.slides ?? [];
    const currentSlide = slides[Math.min(activeSlideIdx, Math.max(0, slides.length - 1))];
    const hasMultipleSlides = slides.length > 1;

    return (
      <div
        ref={containerRef}
        className="relative w-full overflow-hidden bg-pure-white select-none"
        style={{ touchAction: "pan-y" }}
      >
        {!currentSlide ? (
          <div
            className={`w-full flex items-center justify-center bg-light-gray/70 ${
              parsed.type === "reel" ? "aspect-[4/5]" : "aspect-square"
            }`}
          >
            {inView && <JupiLoader size="sm" />}
          </div>
        ) : (
          <div className="relative w-full bg-pure-white">
            {currentSlide.videoUrl ? (
              <div className="relative w-full bg-deep-charcoal">
                <video
                  key={currentSlide.videoUrl}
                  src={currentSlide.videoUrl}
                  poster={currentSlide.imageUrl}
                  playsInline
                  autoPlay
                  loop
                  muted={videoMuted}
                  className="w-full max-h-[520px] object-cover block"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setVideoMuted((m) => !m);
                  }}
                  aria-label={videoMuted ? "Nyalakan suara" : "Matikan suara"}
                  className="absolute bottom-3 right-3 z-20 w-8 h-8 rounded-full bg-deep-charcoal/75 text-pure-white flex items-center justify-center backdrop-blur-xs"
                >
                  {videoMuted ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            ) : (
              <img
                src={currentSlide.imageUrl}
                alt={title || "Postingan Instagram"}
                referrerPolicy="no-referrer"
                loading={eager ? "eager" : "lazy"}
                decoding="async"
                draggable={false}
                onError={() => {
                  // Fallback to official iframe if CDN URL fails to load
                  const fallbackEntry = { ok: false, slides: [] };
                  clientMobileMediaCache.set(parsed.canonicalUrl!, fallbackEntry);
                  setMobileMedia(fallbackEntry);
                }}
                className={`w-full block object-cover bg-pure-white ${
                  parsed.type === "reel"
                    ? "aspect-[4/5] max-h-[480px]"
                    : "h-auto max-h-[520px]"
                }`}
              />
            )}

            {/* Reel indicator & open-on-Instagram pill when direct video stream isn't provided */}
            {parsed.type === "reel" && !currentSlide.videoUrl && (
              <a
                href={parsed.canonicalUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-deep-charcoal/80 text-pure-white text-[11px] font-headline font-bold shadow-sm"
              >
                <Play className="w-3 h-3 fill-pure-white" />
                <span>Tonton Reel</span>
              </a>
            )}

            {/* Carousel Controls & Pagination */}
            {hasMultipleSlides && (
              <>
                <span className="pointer-events-none absolute top-2.5 right-2.5 z-20 px-2 py-0.5 rounded-full bg-deep-charcoal/70 text-pure-white font-mono text-[10px] font-bold tabular-nums">
                  {activeSlideIdx + 1}/{slides.length}
                </span>

                {activeSlideIdx > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveSlideIdx((i) => Math.max(0, i - 1));
                    }}
                    aria-label="Slide sebelumnya"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-pure-white/90 text-deep-charcoal shadow-md flex items-center justify-center active:scale-95 transition-transform"
                  >
                    <ChevronLeft className="w-4 h-4" strokeWidth={2.5} />
                  </button>
                )}

                {activeSlideIdx < slides.length - 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveSlideIdx((i) =>
                        Math.min(slides.length - 1, i + 1)
                      );
                    }}
                    aria-label="Slide berikutnya"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-pure-white/90 text-deep-charcoal shadow-md flex items-center justify-center active:scale-95 transition-transform"
                  >
                    <ChevronRight className="w-4 h-4" strokeWidth={2.5} />
                  </button>
                )}

                <div className="pointer-events-none absolute bottom-2.5 inset-x-0 z-20 flex items-center justify-center gap-1.5">
                  {slides.map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-1.5 rounded-full transition-all duration-200 ${
                        idx === activeSlideIdx
                          ? "w-4 bg-pure-white shadow-xs"
                          : "w-1.5 bg-pure-white/55"
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  const isMobileWidth = containerWidth > 0 && containerWidth < 480;
  // Instagram's official /embed/ natively adapts cleanly down to ~340px width.
  // Only downscale gently on ultra-narrow screens (< 340px) so mobile posts stay sharp & full-width.
  const MIN_IG_EMBED_WIDTH = 340;
  const needsNarrowScale = isMobileWidth && containerWidth < MIN_IG_EMBED_WIDTH;
  const scale = needsNarrowScale ? containerWidth / MIN_IG_EMBED_WIDTH : 1;
  const renderWidth = needsNarrowScale
    ? MIN_IG_EMBED_WIDTH
    : containerWidth || 540;

  const fallbackTotalHeight = isMobileWidth
    ? Math.round(renderWidth * (parsed.type === "reel" ? 1.45 : 1.1)) +
      TOP_HEADER_PX +
      BOTTOM_FOOTER_PX
    : compact
    ? 560
    : parsed.type === "reel"
    ? 760
    : 710;
  const activeTotalHeight = measuredTotalHeight ?? fallbackTotalHeight;
  const visibleMediaHeight = Math.max(
    isMobileWidth ? 260 : 300,
    activeTotalHeight - TOP_HEADER_PX - BOTTOM_FOOTER_PX
  );
  const scaledHeight = Math.round(visibleMediaHeight * scale);

  return (
    <div
      ref={containerRef}
      className="group/media relative w-full overflow-hidden bg-pure-white select-none"
      style={thumbnailUrl ? undefined : { height: `${scaledHeight}px` }}
    >
      {/* Curated Image OR Lazy Bidirectional Official Instagram Iframe */}
      {thumbnailUrl ? (
        <img
          src={thumbnailUrl}
          alt={title || "Postingan"}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          className="w-full h-auto block object-cover bg-pure-white"
        />
      ) : (
        <>
          {(!inView || !viewportChecked || containerWidth === 0 || !iframeLoaded) && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-light-gray">
              {inView && <JupiLoader size="sm" />}
            </div>
          )}

          {inView && viewportChecked && containerWidth > 0 && (
            <div
              style={{
                width: scale < 1 ? `${renderWidth}px` : "100%",
                height: `${visibleMediaHeight}px`,
                transform: scale < 1 ? `scale(${scale})` : undefined,
                transformOrigin: "top left",
              }}
            >
              <iframe
                ref={iframeRef}
                src={parsed.embedIframeUrl}
                title={title || "Instagram Media"}
                loading="lazy"
                scrolling="no"
                onLoad={() => setIframeLoaded(true)}
                className="w-full border-0 block bg-pure-white"
                style={{
                  height: `${activeTotalHeight}px`,
                  marginTop: `-${TOP_HEADER_PX}px`,
                }}
                allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
              />
            </div>
          )}
        </>
      )}

      {/* Thin Dark Left & Right Edge Gradients on Hover (makes carousel slide buttons stand out, pointer-events-none so arrows stay clickable!) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-16 z-20 bg-gradient-to-r from-black/45 via-black/15 to-transparent opacity-0 group-hover/media:opacity-100 transition-opacity duration-200"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-16 z-20 bg-gradient-to-l from-black/45 via-black/15 to-transparent opacity-0 group-hover/media:opacity-100 transition-opacity duration-200"
      />

      {/* Center Interaction Layer: right-click shows "View on Instagram" next to pointer; left/right edges stay open for IG carousel arrows */}
      <div
        onContextMenu={handleMediaRightClick}
        onClick={() => popover && setPopover(null)}
        style={{ touchAction: "pan-y" }}
        className={`absolute z-20 left-[42px] right-[42px] sm:left-[56px] sm:right-[56px] top-0 ${
          parsed.type === "reel" ? "bottom-[52px]" : "bottom-0"
        }`}
        aria-label="Klik kanan untuk opsi View on Instagram"
      />

      {/* Floating "View on Instagram" Button next to Pointer */}
      {popover && (
        <div
          className="absolute z-30 transition-all duration-150"
          style={{ left: `${popover.x}px`, top: `${popover.y}px` }}
          onClick={(e) => e.stopPropagation()}
        >
          <a
            href={parsed.canonicalUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setPopover(null)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-deep-charcoal/95 hover:bg-primary-indigo text-pure-white text-xs font-headline font-bold shadow-lg border border-pure-white/15 whitespace-nowrap transition-colors"
          >
            <Instagram className="w-3.5 h-3.5 shrink-0" />
            <span>View on Instagram</span>
            <ExternalLink className="w-3 h-3 opacity-80 shrink-0" />
          </a>
        </div>
      )}
    </div>
  );
}
