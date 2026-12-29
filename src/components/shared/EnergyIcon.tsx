interface EnergyIconProps {
  className?: string;
  inactive?: boolean;
  alt?: string;
}

/**
 * Official Scrolio Energy icon (`/images/Icon_Energy.svg`, 81x98).
 */
export function EnergyIcon({
  className = "w-5 h-5",
  inactive = false,
  alt = "Energy",
}: EnergyIconProps) {
  return (
    <img
      src="/images/Icon_Energy.svg"
      alt={alt}
      width={81}
      height={98}
      draggable={false}
      className={`inline-block shrink-0 object-contain select-none transition-all duration-300 ${
        inactive ? "grayscale opacity-45" : ""
      } ${className}`}
    />
  );
}
