interface StreakIconProps {
  className?: string;
  inactive?: boolean;
  alt?: string;
}

/**
 * Official Scrolio Daily Streak icon (`/images/Icon_Streak.svg`, 95x140).
 */
export function StreakIcon({
  className = "w-5 h-5",
  inactive = false,
  alt = "Daily Streak",
}: StreakIconProps) {
  return (
    <img
      src="/images/Icon_Streak.svg"
      alt={alt}
      width={95}
      height={140}
      draggable={false}
      className={`inline-block shrink-0 object-contain select-none transition-all duration-300 ${
        inactive ? "grayscale opacity-45" : ""
      } ${className}`}
    />
  );
}
