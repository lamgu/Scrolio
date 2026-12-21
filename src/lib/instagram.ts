export interface ParsedInstagramUrl {
  valid: boolean;
  type?: "p" | "reel" | "tv";
  shortcode?: string;
  canonicalUrl?: string;
  embedIframeUrl?: string;
  embedCaptionedUrl?: string;
}

const IG_REGEX =
  /^https?:\/\/(?:www\.)?instagram\.com\/(?:[a-zA-Z0-9._]+\/)?(p|reel|reels|tv)\/([a-zA-Z0-9_-]+)/i;

/**
 * Parses and normalizes official Instagram post/reel/TV URLs without scraping.
 * Supports:
 * - https://www.instagram.com/p/SHORTCODE/
 * - https://www.instagram.com/reel/SHORTCODE/
 * - https://www.instagram.com/reels/SHORTCODE/
 * - https://www.instagram.com/username/p/SHORTCODE/
 */
export function parseInstagramUrl(rawUrl: string): ParsedInstagramUrl {
  if (!rawUrl || typeof rawUrl !== "string") {
    return { valid: false };
  }

  const trimmed = rawUrl.trim();
  const match = trimmed.match(IG_REGEX);
  if (!match) {
    return { valid: false };
  }

  const rawType = match[1].toLowerCase();
  const type: "p" | "reel" | "tv" =
    rawType === "reels" ? "reel" : (rawType as "p" | "reel" | "tv");
  const shortcode = match[2];

  const canonicalUrl = `https://www.instagram.com/${type}/${shortcode}/`;
  const embedIframeUrl = `https://www.instagram.com/${type}/${shortcode}/embed/`;
  const embedCaptionedUrl = `https://www.instagram.com/${type}/${shortcode}/embed/captioned/`;

  return {
    valid: true,
    type,
    shortcode,
    canonicalUrl,
    embedIframeUrl,
    embedCaptionedUrl,
  };
}
