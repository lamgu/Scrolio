import { NextResponse } from "next/server";
import { parseInstagramUrl } from "@/lib/instagram";

export interface InstagramMediaSlide {
  imageUrl: string;
  videoUrl: string | null;
}

interface CachedMediaPayload {
  ok: boolean;
  type: "p" | "reel" | "tv";
  canonicalUrl: string;
  slides: InstagramMediaSlide[];
  expiresAt: number;
}

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_CACHE_ENTRIES = 200;
const mediaCache = new Map<string, CachedMediaPayload>();

const MOBILE_EMBED_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1";

function decodeInstagramUrl(raw: string): string {
  return raw
    .replace(/\\+\//g, "/")
    .replace(/\\+u0026/gi, "&")
    .replace(/\\+u0025/gi, "%")
    .replace(/&amp;/g, "&")
    .replace(/\\+$/g, "")
    .trim();
}

function isAllowedInstagramCdnUrl(urlStr: string): boolean {
  try {
    const u = new URL(urlStr);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    return (
      host.endsWith(".fbcdn.net") ||
      host.endsWith(".cdninstagram.com") ||
      host === "cdninstagram.com"
    );
  } catch {
    return false;
  }
}

/**
 * Linear O(N) extractor for Instagram's embedded `"contextJSON":"..."` payload.
 * Returns exact `gql_data.shortcode_media` (including per-slide video_url for Reels & Carousels).
 */
function extractShortcodeMediaFromContextJson(
  html: string
): Record<string, unknown> | null {
  const keyMatch = /["']contextJSON["']\s*:\s*"/.exec(html);
  if (!keyMatch) return null;

  const strStart = keyMatch.index + keyMatch[0].length - 1; // points at opening "
  let i = strStart + 1;
  let escaped = false;
  let strEnd = -1;

  while (i < html.length) {
    const ch = html[i];
    if (escaped) {
      escaped = false;
    } else if (ch === "\\") {
      escaped = true;
    } else if (ch === '"') {
      strEnd = i + 1;
      break;
    }
    i++;
  }

  if (strEnd === -1) return null;

  try {
    const jsonString = JSON.parse(html.slice(strStart, strEnd)) as string;
    const contextObj = JSON.parse(jsonString) as {
      gql_data?: { shortcode_media?: Record<string, unknown> };
    };
    return contextObj?.gql_data?.shortcode_media ?? null;
  } catch {
    return null;
  }
}

function extractSlidesFromEmbedHtml(html: string): InstagramMediaSlide[] {
  const slides: InstagramMediaSlide[] = [];
  const seenImages = new Set<string>();

  // 1. Primary: Exact structured extraction from Instagram's contextJSON.gql_data.shortcode_media
  const shortcodeMedia = extractShortcodeMediaFromContextJson(html);
  if (shortcodeMedia) {
    const sidecar = shortcodeMedia.edge_sidecar_to_children as
      | { edges?: Array<{ node?: Record<string, unknown> }> }
      | undefined;

    if (Array.isArray(sidecar?.edges) && sidecar.edges.length > 0) {
      for (const edge of sidecar.edges) {
        const node = edge?.node;
        if (!node) continue;
        const imgRaw = typeof node.display_url === "string" ? node.display_url : "";
        const vidRaw = typeof node.video_url === "string" ? node.video_url : "";
        const img = imgRaw ? decodeInstagramUrl(imgRaw) : "";
        const vid = vidRaw ? decodeInstagramUrl(vidRaw) : "";

        if (img && isAllowedInstagramCdnUrl(img) && !seenImages.has(img)) {
          seenImages.add(img);
          slides.push({
            imageUrl: img,
            videoUrl: vid && isAllowedInstagramCdnUrl(vid) ? vid : null,
          });
        }
      }
      if (slides.length > 0) return slides.slice(0, 10);
    }

    const singleImgRaw =
      typeof shortcodeMedia.display_url === "string"
        ? shortcodeMedia.display_url
        : "";
    const singleVidRaw =
      typeof shortcodeMedia.video_url === "string"
        ? shortcodeMedia.video_url
        : "";
    const singleImg = singleImgRaw ? decodeInstagramUrl(singleImgRaw) : "";
    const singleVid = singleVidRaw ? decodeInstagramUrl(singleVidRaw) : "";

    if (singleImg && isAllowedInstagramCdnUrl(singleImg)) {
      slides.push({
        imageUrl: singleImg,
        videoUrl: singleVid && isAllowedInstagramCdnUrl(singleVid) ? singleVid : null,
      });
      return slides;
    }
  }

  // 2. Fallback regex extraction if contextJSON structure changes
  const displayRegex = /display_url(?:\\)?"\s*:\s*(?:\\)?"(https:[^",}]+)/g;
  const videoRegex = /video_url(?:\\)?"\s*:\s*(?:\\)?"(https:[^",}]+)/g;

  const videoMatches: { index: number; url: string }[] = [];
  let vm: RegExpExecArray | null;
  while ((vm = videoRegex.exec(html)) !== null) {
    const decoded = decodeInstagramUrl(vm[1]);
    if (isAllowedInstagramCdnUrl(decoded)) {
      videoMatches.push({ index: vm.index, url: decoded });
    }
  }

  let dm: RegExpExecArray | null;
  while ((dm = displayRegex.exec(html)) !== null) {
    const decoded = decodeInstagramUrl(dm[1]);
    if (!isAllowedInstagramCdnUrl(decoded) || seenImages.has(decoded)) continue;
    seenImages.add(decoded);

    slides.push({
      imageUrl: decoded,
      videoUrl: null,
    });
  }

  // If single-slide media has an extracted video_url, attach it cleanly
  if (slides.length === 1 && videoMatches.length > 0 && !slides[0].videoUrl) {
    slides[0].videoUrl = videoMatches[0].url;
  }

  // 3. Final fallback to the primary EmbeddedMediaImage element in the embed HTML
  if (slides.length === 0) {
    const mainMatch = html.match(
      /class="EmbeddedMediaImage"[^>]*src="([^"]+)"/
    );
    if (mainMatch?.[1]) {
      const decoded = decodeInstagramUrl(mainMatch[1]);
      if (isAllowedInstagramCdnUrl(decoded)) {
        slides.push({
          imageUrl: decoded,
          videoUrl: videoMatches[0]?.url ?? null,
        });
      }
    }
  }

  return slides.slice(0, 10);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawUrl = searchParams.get("url") ?? "";
  const parsed = parseInstagramUrl(rawUrl);

  if (
    !parsed.valid ||
    !parsed.embedIframeUrl ||
    !parsed.canonicalUrl ||
    !parsed.type ||
    !parsed.shortcode
  ) {
    return NextResponse.json(
      { ok: false, error: "Invalid Instagram URL", slides: [] },
      { status: 400 }
    );
  }

  const cacheKey = `${parsed.type}:${parsed.shortcode}`;
  const cached = mediaCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json(
      {
        ok: cached.ok,
        type: cached.type,
        canonicalUrl: cached.canonicalUrl,
        slides: cached.slides,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=1800, stale-while-revalidate=3600",
        },
      }
    );
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);

    const res = await fetch(parsed.embedIframeUrl, {
      headers: {
        "User-Agent": MOBILE_EMBED_UA,
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: controller.signal,
      cache: "no-store",
    });

    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          type: parsed.type,
          canonicalUrl: parsed.canonicalUrl,
          slides: [],
        },
        { status: 200 }
      );
    }

    const html = await res.text();
    const slides = extractSlidesFromEmbedHtml(html);
    const payload: CachedMediaPayload = {
      ok: slides.length > 0,
      type: parsed.type,
      canonicalUrl: parsed.canonicalUrl,
      slides,
      expiresAt: Date.now() + (slides.length > 0 ? CACHE_TTL_MS : 60_000),
    };

    if (mediaCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = mediaCache.keys().next().value;
      if (oldestKey) mediaCache.delete(oldestKey);
    }
    mediaCache.set(cacheKey, payload);

    return NextResponse.json(
      {
        ok: payload.ok,
        type: payload.type,
        canonicalUrl: payload.canonicalUrl,
        slides: payload.slides,
      },
      {
        headers: {
          "Cache-Control": payload.ok
            ? "public, max-age=1800, stale-while-revalidate=3600"
            : "no-store",
        },
      }
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        type: parsed.type,
        canonicalUrl: parsed.canonicalUrl,
        slides: [],
      },
      { status: 200 }
    );
  }
}
