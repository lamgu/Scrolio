export interface ViewportSize {
  w: number;
  h: number;
}

export interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export type TooltipPlacement = "right" | "left" | "bottom" | "top" | "center";

export interface TooltipPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: TooltipPlacement;
}

const VIEWPORT_MARGIN = 12;
const SPOTLIGHT_PADDING = 8;
const TOOLTIP_GAP = 14;

/**
 * Computes a viewport-clamped spotlight box from a DOM element's bounding rect.
 */
export function computeSpotlightRect(
  domRect: Pick<DOMRect, "top" | "left" | "right" | "bottom" | "width" | "height">,
  viewport: ViewportSize
): RectBox {
  const top = Math.max(VIEWPORT_MARGIN / 2, domRect.top - SPOTLIGHT_PADDING);
  const left = Math.max(VIEWPORT_MARGIN / 2, domRect.left - SPOTLIGHT_PADDING);
  const maxRight = Math.min(
    viewport.w - VIEWPORT_MARGIN / 2,
    domRect.right + SPOTLIGHT_PADDING
  );
  const maxBottom = Math.min(
    viewport.h - VIEWPORT_MARGIN / 2,
    domRect.bottom + SPOTLIGHT_PADDING
  );

  return {
    top,
    left,
    width: Math.max(40, maxRight - left),
    height: Math.max(40, maxBottom - top),
  };
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(Math.max(value, min), max);
}

function computeOverlapArea(a: RectBox, b: RectBox): number {
  const xOverlap = Math.max(
    0,
    Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left)
  );
  const yOverlap = Math.max(
    0,
    Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top)
  );
  return xOverlap * yOverlap;
}

/**
 * Chooses the adaptive tooltip placement (right, left, bottom, top) that
 * stays inside the viewport and minimizes or eliminates overlap with the spotlight.
 */
export function computeTooltipPosition(input: {
  spotlight: RectBox | null;
  tooltipHeight: number;
  viewport: ViewportSize;
}): TooltipPosition {
  const { spotlight, tooltipHeight, viewport } = input;
  const isMobile = viewport.w < 640;
  const width = Math.min(isMobile ? 340 : 352, viewport.w - VIEWPORT_MARGIN * 2);
  const maxHeight = Math.min(isMobile ? 360 : 440, viewport.h - VIEWPORT_MARGIN * 2);
  const actualH = Math.min(Math.max(tooltipHeight, 180), maxHeight);

  if (!spotlight) {
    return {
      top: clamp((viewport.h - actualH) / 2, VIEWPORT_MARGIN, viewport.h - actualH - VIEWPORT_MARGIN),
      left: clamp((viewport.w - width) / 2, VIEWPORT_MARGIN, viewport.w - width - VIEWPORT_MARGIN),
      width,
      maxHeight,
      placement: "center",
    };
  }

  const maxTop = viewport.h - actualH - VIEWPORT_MARGIN;
  const maxLeft = viewport.w - width - VIEWPORT_MARGIN;
  const centeredLeft = clamp(
    spotlight.left + (spotlight.width - width) / 2,
    VIEWPORT_MARGIN,
    maxLeft
  );
  const alignedTop = clamp(spotlight.top, VIEWPORT_MARGIN, maxTop);

  const candidates: {
    placement: TooltipPlacement;
    top: number;
    left: number;
    availableSpace: number;
  }[] = [
    {
      placement: "right",
      top: alignedTop,
      left: clamp(spotlight.left + spotlight.width + TOOLTIP_GAP, VIEWPORT_MARGIN, maxLeft),
      availableSpace: viewport.w - (spotlight.left + spotlight.width + TOOLTIP_GAP + VIEWPORT_MARGIN),
    },
    {
      placement: "left",
      top: alignedTop,
      left: clamp(spotlight.left - width - TOOLTIP_GAP, VIEWPORT_MARGIN, maxLeft),
      availableSpace: spotlight.left - TOOLTIP_GAP - VIEWPORT_MARGIN,
    },
    {
      placement: "bottom",
      top: clamp(spotlight.top + spotlight.height + TOOLTIP_GAP, VIEWPORT_MARGIN, maxTop),
      left: centeredLeft,
      availableSpace: viewport.h - (spotlight.top + spotlight.height + TOOLTIP_GAP + VIEWPORT_MARGIN),
    },
    {
      placement: "top",
      top: clamp(spotlight.top - actualH - TOOLTIP_GAP, VIEWPORT_MARGIN, maxTop),
      left: centeredLeft,
      availableSpace: spotlight.top - TOOLTIP_GAP - VIEWPORT_MARGIN,
    },
  ];

  let best = candidates[0];
  let bestScore = Number.NEGATIVE_INFINITY;

  for (const c of candidates) {
    const box: RectBox = { top: c.top, left: c.left, width, height: actualH };
    const overlap = computeOverlapArea(box, spotlight);
    const fitsCleanly =
      c.placement === "right" || c.placement === "left"
        ? c.availableSpace >= width
        : c.availableSpace >= actualH;

    // Heavily penalize overlap; among zero-overlap options prefer ones that fit cleanly
    const score =
      -overlap * 100 +
      (fitsCleanly ? 100000 : 0) +
      c.availableSpace +
      (isMobile && (c.placement === "bottom" || c.placement === "top") ? 5000 : 0);

    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }

  return {
    top: best.top,
    left: best.left,
    width,
    maxHeight,
    placement: best.placement,
  };
}
