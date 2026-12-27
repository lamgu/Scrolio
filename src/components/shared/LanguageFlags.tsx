import type { AppLanguage } from "@/lib/i18n";

interface FlagIconProps {
  lang: AppLanguage;
  size?: number;
  className?: string;
}

/**
 * Crisp circular flag SVGs (avoids Windows emoji fallback letters like "ID"/"GB").
 */
export function LanguageFlagCircle({
  lang,
  size = 28,
  className = "",
}: FlagIconProps) {
  if (lang === "id") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className={`rounded-full shrink-0 ring-1 ring-black/10 ${className}`}
      >
        <clipPath id="scrolio-flag-id">
          <circle cx="16" cy="16" r="16" />
        </clipPath>
        <g clipPath="url(#scrolio-flag-id)">
          <rect x="0" y="0" width="32" height="16" fill="#E70011" />
          <rect x="0" y="16" width="32" height="16" fill="#FFFFFF" />
        </g>
      </svg>
    );
  }

  // English (United Kingdom circular flag)
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={`rounded-full shrink-0 ring-1 ring-black/10 ${className}`}
    >
      <clipPath id="scrolio-flag-en">
        <circle cx="16" cy="16" r="16" />
      </clipPath>
      <g clipPath="url(#scrolio-flag-en)">
        <rect x="0" y="0" width="32" height="32" fill="#012169" />
        {/* White diagonals */}
        <path
          d="M-4 -4 L36 36 M36 -4 L-4 36"
          stroke="#FFFFFF"
          strokeWidth="6"
        />
        {/* Red diagonals */}
        <path
          d="M-4 -4 L36 36 M36 -4 L-4 36"
          stroke="#C8102E"
          strokeWidth="2.4"
        />
        {/* White cross */}
        <path d="M16 0 V32 M0 16 H32" stroke="#FFFFFF" strokeWidth="9" />
        {/* Red cross */}
        <path d="M16 0 V32 M0 16 H32" stroke="#C8102E" strokeWidth="5.2" />
      </g>
    </svg>
  );
}
