interface ScrolioLogoProps {
  variant?: "full" | "mini";
  className?: string;
  alt?: string;
}

/**
 * Official Scrolio SVG logos:
 * - `full`: Horizontal wordmark (`/images/Logo_Scrolio..svg`, 290x81)
 * - `mini`: Compact mark (`/images/Logo_Scrolio._Minimaze.svg`, 138x151)
 *
 * Best rendered on white or light backgrounds for crisp contrast.
 */
export function ScrolioLogo({
  variant = "full",
  className,
  alt = "Scrolio",
}: ScrolioLogoProps) {
  const isMini = variant === "mini";

  return (
    <img
      src={
        isMini
          ? "/images/Logo_Scrolio._Minimaze.svg"
          : "/images/Logo_Scrolio..svg"
      }
      alt={alt}
      width={isMini ? 138 : 290}
      height={isMini ? 151 : 81}
      draggable={false}
      className={`object-contain select-none ${
        className ?? (isMini ? "h-8 w-8" : "h-8 w-auto")
      }`}
    />
  );
}
