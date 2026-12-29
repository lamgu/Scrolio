interface XpIconProps {
  className?: string;
  alt?: string;
}

/**
 * Official Scrolio XP badge icon (`/images/XP_Logo.svg`, 95x95).
 */
export function XpIcon({ className = "w-4 h-4", alt = "XP" }: XpIconProps) {
  return (
    <img
      src="/images/XP_Logo.svg"
      alt={alt}
      width={95}
      height={95}
      draggable={false}
      className={`inline-block shrink-0 object-contain select-none ${className}`}
    />
  );
}
