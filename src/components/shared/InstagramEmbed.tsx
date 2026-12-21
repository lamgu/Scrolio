"use client";

import { useEffect, useRef, useState } from "react";
import { Instagram } from "lucide-react";
import { parseInstagramUrl } from "@/lib/instagram";

interface InstagramEmbedProps {
  url: string;
  thumbnailUrl?: string;
  title?: string;
  compact?: boolean;
  eager?: boolean;
}

/**
 * Clean media-only Instagram Embed.
 * - Uses official Instagram `/embed/` iframe lazily mounted via IntersectionObserver.
 * - Listens to Instagram's official `MEASURE` postMessage so the media height adapts
 *   proportionally to the feed width without cropping the photo/video.
 * - Masks Instagram's duplicate top header (54px) and bottom IG action footer so only
 *   the media sits inside Scrolio's own Instagram-style card chrome.
 */
export function InstagramEmbed({
  url,
  thumbnailUrl,
  title,
  compact = false,
  eager = false,
}: InstagramEmbedProps) {
  const parsed = parseInstagramUrl(url);
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const [inView, setInView] = useState<boolean>(eager);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [measuredTotalHeight, setMeasuredTotalHeight] = useState<number | null>(
    null
  );

  // Official Instagram uncaptioned `/embed/` chrome dimensions:
  // Top IG creator header is fixed at 54px.
  // Bottom IG footer (View more + IG icons + Add comment) is trimmed safely so media isn't cropped.
  const TOP_HEADER_PX = 54;
  const BOTTOM_FOOTER_PX = parsed.type === "reel" ? 96 : 112;

  useEffect(() => {
    setIframeLoaded(false);
    setMeasuredTotalHeight(null);
  }, [url]);

  useEffect(() => {
    if (eager || inView) return;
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
      { rootMargin: "160px 0px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [eager, inView]);

  // Listen for Instagram's official MEASURE postMessage for exact uncropped aspect ratio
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
          if (h > 200 && h < 1800) {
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

  if (!parsed.valid || !parsed.embedIframeUrl) {
    return (
      <div className="w-full aspect-square bg-light-gray flex flex-col items-center justify-center gap-2 text-subtle-ink">
        <Instagram className="w-7 h-7" />
        <span className="text-xs font-medium">URL Instagram tidak valid</span>
      </div>
    );
  }

  // If Admin provided a direct curated image URL, render exact uncropped image edge-to-edge
  if (thumbnailUrl) {
    return (
      <div className="w-full bg-light-gray overflow-hidden">
        <img
          src={thumbnailUrl}
          alt={title || "Postingan"}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          className="w-full h-auto block object-contain bg-pure-white"
        />
      </div>
    );
  }

  // Default comfortable frame height before MEASURE fires; adapts smoothly once MEASURE arrives
  const fallbackTotalHeight = compact
    ? 520
    : parsed.type === "reel"
    ? 720
    : 640;
  const activeTotalHeight = measuredTotalHeight ?? fallbackTotalHeight;
  const visibleMediaHeight = Math.max(
    320,
    activeTotalHeight - TOP_HEADER_PX - BOTTOM_FOOTER_PX
  );

  return (
    <div
      ref={containerRef}
      className="relative w-full overflow-hidden bg-light-gray"
      style={{ height: `${visibleMediaHeight}px` }}
    >
      {(!inView || !iframeLoaded) && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-light-gray">
          <div className="w-7 h-7 rounded-full border-2 border-primary-indigo/25 border-t-primary-indigo animate-spin" />
        </div>
      )}

      {inView && (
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
      )}
    </div>
  );
}
