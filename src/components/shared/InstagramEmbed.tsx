"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, Instagram } from "lucide-react";
import { parseInstagramUrl } from "@/lib/instagram";
import { JupiLoader } from "@/components/shared/JupiLoader";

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
  const [measuredTotalHeight, setMeasuredTotalHeight] = useState<number | null>(
    null
  );
  const [popover, setPopover] = useState<FloatingPopoverPos | null>(null);

  // Official Instagram uncaptioned `/embed/` chrome dimensions:
  // Top IG creator header = 54px.
  // Bottom IG footer ("View more on Instagram" + IG action row + likes + "Add a comment...") = ~174px on posts, ~156px on reels.
  const TOP_HEADER_PX = 54;
  const BOTTOM_FOOTER_PX = parsed.type === "reel" ? 156 : 174;

  useEffect(() => {
    setIframeLoaded(false);
    setMeasuredTotalHeight(null);
    setPopover(null);
  }, [url]);

  // Track container width so narrow mobile screens scale Instagram's 400px+ embed cleanly edge-to-edge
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

  // Bidirectional IntersectionObserver: mounts near viewport and unmounts offscreen cards above/below to save memory
  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = Boolean(entries[0]?.isIntersecting);
        setInView(visible);
        if (!visible) {
          setIframeLoaded(false);
          setPopover(null);
        }
      },
      // Keep ~1 post above and ~1 post below warm; unload posts scrolled further away
      { rootMargin: "420px 0px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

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

  const isMobileWidth = containerWidth > 0 && containerWidth < 480;
  const MOBILE_LAYOUT_WIDTH = 980;
  const scale = isMobileWidth ? containerWidth / MOBILE_LAYOUT_WIDTH : 1;
  const renderWidth = isMobileWidth ? MOBILE_LAYOUT_WIDTH : containerWidth || 540;

  const fallbackTotalHeight = isMobileWidth
    ? parsed.type === "reel"
      ? 1420
      : 1208
    : compact
    ? 560
    : parsed.type === "reel"
    ? 760
    : 710;
  const activeTotalHeight = measuredTotalHeight ?? fallbackTotalHeight;
  const visibleMediaHeight = Math.max(
    300,
    activeTotalHeight - TOP_HEADER_PX - BOTTOM_FOOTER_PX
  );
  const scaledHeight = Math.round(visibleMediaHeight * scale);

  return (
    <div
      ref={containerRef}
      className="group/media relative w-full overflow-hidden bg-light-gray select-none"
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
          {(!inView || containerWidth === 0 || !iframeLoaded) && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-light-gray">
              {inView && <JupiLoader size="sm" />}
            </div>
          )}

          {inView && containerWidth > 0 && (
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

      {/* Center Interaction Layer: right-click shows "View on Instagram" next to pointer; left/right 56px stay open for IG carousel arrows */}
      <div
        onContextMenu={handleMediaRightClick}
        onClick={() => popover && setPopover(null)}
        className={`absolute z-20 left-[56px] right-[56px] top-0 ${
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
