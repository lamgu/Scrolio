interface QuestIconProps {
  className?: string;
  alt?: string;
}

/**
 * Official Scrolio Daily Quest icon (`/images/Icon_Quest.svg`, 95x95).
 */
export function QuestIcon({
  className = "w-5 h-5",
  alt = "Daily Quest",
}: QuestIconProps) {
  return (
    <img
      src="/images/Icon_Quest.svg"
      alt={alt}
      width={95}
      height={95}
      draggable={false}
      className={`inline-block shrink-0 object-contain select-none ${className}`}
    />
  );
}
