export type MascotKey = "tilo" | "bibi" | "jupi";

export interface MascotMeta {
  key: MascotKey;
  name: string;
  src: string;
  competency: string;
  keyword: string;
  primaryHex: string;
  surfaceBgClass: string;
  borderClass: string;
  naturalWidth: number;
  naturalHeight: number;
}

export const OFFICIAL_MASCOTS: Record<MascotKey, MascotMeta> = {
  tilo: {
    key: "tilo",
    name: "Tilo",
    src: "/images/tilo.svg",
    competency: "Understanding Problems",
    keyword: "Understand",
    primaryHex: "#F5D66E",
    surfaceBgClass: "bg-warm-cream",
    borderClass: "border-soft-yellow/80",
    naturalWidth: 48,
    naturalHeight: 94,
  },
  bibi: {
    key: "bibi",
    name: "Bibi",
    src: "/images/bibi.svg",
    competency: "Analyzing Perspectives",
    keyword: "Analyze",
    primaryHex: "#FF826E",
    surfaceBgClass: "bg-secondary-soft",
    borderClass: "border-secondary-coral/35",
    naturalWidth: 73,
    naturalHeight: 47,
  },
  jupi: {
    key: "jupi",
    name: "Jupi",
    src: "/images/jupi.svg",
    competency: "Speaking",
    keyword: "Express",
    primaryHex: "#6258D9",
    surfaceBgClass: "bg-primary-soft",
    borderClass: "border-primary-indigo/25",
    naturalWidth: 52,
    naturalHeight: 61,
  },
};

const LEGACY_MASCOT_MAP: Record<string, string> = {
  "/images/scrolio-mascot.png": "/images/jupi.svg",
  "/images/mascot-understanding.jpg": "/images/tilo.svg",
  "/images/mascot-perspectives.jpg": "/images/bibi.svg",
  "/images/mascot-speaking.jpg": "/images/jupi.svg",
  "/images/Jupi.svg": "/images/jupi.svg",
  "/images/Tilo.svg": "/images/tilo.svg",
  "/images/Bibi.svg": "/images/bibi.svg",
};

/**
 * Resolves legacy mascot avatar paths stored in existing DB records
 * to the official SVG mascots without mutating database state.
 */
export function resolveMascotAvatar(avatarUrl?: string | null): string {
  if (!avatarUrl) return OFFICIAL_MASCOTS.jupi.src;
  return LEGACY_MASCOT_MAP[avatarUrl] ?? avatarUrl;
}

export function isOfficialMascotSvg(src?: string | null): boolean {
  if (!src) return false;
  const lower = src.toLowerCase();
  return (
    lower.endsWith("/jupi.svg") ||
    lower.endsWith("/tilo.svg") ||
    lower.endsWith("/bibi.svg")
  );
}

interface ScrolioMascotProps {
  name: MascotKey;
  className?: string;
  alt?: string;
}

/**
 * Renders an official Scrolio SVG mascot preserving its exact original aspect ratio
 * with object-contain and zero color distortion or cropping.
 */
export function ScrolioMascot({ name, className = "w-10 h-10", alt }: ScrolioMascotProps) {
  const meta = OFFICIAL_MASCOTS[name];
  return (
    <img
      src={meta.src}
      alt={alt || `${meta.name} — ${meta.competency}`}
      width={meta.naturalWidth}
      height={meta.naturalHeight}
      className={`object-contain select-none ${className}`}
    />
  );
}

interface MascotTrioProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Displays all three official Scrolio mascots (Tilo, Bibi, Jupi) balanced proportionally
 * according to their natural SVG shapes (Tilo tall, Bibi wide, Jupi medium).
 */
export function MascotTrio({ size = "md", className = "" }: MascotTrioProps) {
  const dims =
    size === "sm"
      ? { tilo: "h-12 w-auto", bibi: "h-8 w-auto", jupi: "h-10 w-auto", gap: "gap-3" }
      : size === "lg"
      ? { tilo: "h-20 w-auto", bibi: "h-12 w-auto", jupi: "h-16 w-auto", gap: "gap-5" }
      : { tilo: "h-16 w-auto", bibi: "h-10 w-auto", jupi: "h-12 w-auto", gap: "gap-4" };

  return (
    <div
      className={`inline-flex items-end justify-center ${dims.gap} ${className}`}
      aria-label="Maskot resmi Scrolio: Tilo, Bibi, dan Jupi"
    >
      <img
        src={OFFICIAL_MASCOTS.tilo.src}
        alt="Tilo — Understanding Problems"
        width={48}
        height={94}
        className={`object-contain ${dims.tilo}`}
      />
      <img
        src={OFFICIAL_MASCOTS.bibi.src}
        alt="Bibi — Analyzing Perspectives"
        width={73}
        height={47}
        className={`object-contain ${dims.bibi}`}
      />
      <img
        src={OFFICIAL_MASCOTS.jupi.src}
        alt="Jupi — Speaking"
        width={52}
        height={61}
        className={`object-contain ${dims.jupi}`}
      />
    </div>
  );
}
