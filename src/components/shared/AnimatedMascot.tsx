"use client";

import { useEffect, useRef, useState } from "react";
import { OFFICIAL_MASCOTS, type MascotKey } from "./ScrolioMascot";

export type MascotMotionState =
  | "none"
  | "idle"
  | "start"
  | "progress"
  | "welldone"
  | "achievement";

interface MascotProps {
  name: MascotKey;
  motion?: MascotMotionState;
  className?: string;
  wrapperClassName?: string;
  delayMs?: number;
  alt?: string;
}

/**
 * Reusable Animated Official Scrolio Mascot wrapper:
 * - Preserves exact original SVG files without color/proportion distortion
 * - Gives Jupi, Tilo, and Bibi their distinct signature personality motions
 * - Automatically pauses idle motion when offscreen or when browser tab is hidden
 * - Honors prefers-reduced-motion cleanly
 */
export function Mascot({
  name,
  motion = "none",
  className = "w-10 h-10",
  wrapperClassName = "",
  delayMs = 0,
  alt,
}: MascotProps) {
  const meta = OFFICIAL_MASCOTS[name];
  const containerRef = useRef<HTMLSpanElement>(null);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);

  const isContinuous = motion === "idle";

  // Pause continuous idle animations when offscreen (Section 9.5 performance rule)
  useEffect(() => {
    if (!isContinuous) return;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        setInView(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.05 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [isContinuous]);

  // Pause continuous animations when browser tab is hidden
  useEffect(() => {
    if (!isContinuous || typeof document === "undefined") return;
    function onVis() {
      setTabVisible(document.visibilityState === "visible");
    }
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [isContinuous]);

  const animClass =
    motion === "none" ? "" : `scrolio-mascot-anim scrolio-${name}-${motion}`;
  const isPaused = isContinuous && (!inView || !tabVisible);

  return (
    <span
      ref={containerRef}
      className={`inline-flex items-center justify-center ${animClass} ${wrapperClassName}`}
      style={{
        animationDelay: delayMs ? `${delayMs}ms` : undefined,
        animationPlayState: isPaused ? "paused" : "running",
      }}
    >
      <img
        src={meta.src}
        alt={alt || `${meta.name} — ${meta.competency}`}
        width={meta.naturalWidth}
        height={meta.naturalHeight}
        className={`object-contain select-none ${className}`}
      />
    </span>
  );
}

export function MascotIdle(props: Omit<MascotProps, "motion">) {
  return <Mascot {...props} motion="idle" />;
}

export function MascotChallengeStart(props: Omit<MascotProps, "motion">) {
  return <Mascot {...props} motion="start" />;
}

export function MascotSuccess(props: Omit<MascotProps, "motion">) {
  return <Mascot {...props} motion="progress" />;
}

export function MascotCelebrate(props: Omit<MascotProps, "motion">) {
  return <Mascot {...props} motion="welldone" />;
}

interface AnimatedMascotTrioProps {
  size?: "sm" | "md" | "lg";
  motion?: MascotMotionState;
  className?: string;
}

/**
 * Animated Trio (Tilo, Bibi, Jupi) with subtle staggered personality motion
 * so all three mascots never move rigidly in unison.
 */
export function AnimatedMascotTrio({
  size = "md",
  motion = "idle",
  className = "",
}: AnimatedMascotTrioProps) {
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
      <Mascot name="tilo" motion={motion} className={dims.tilo} delayMs={0} />
      <Mascot name="bibi" motion={motion} className={dims.bibi} delayMs={120} />
      <Mascot name="jupi" motion={motion} className={dims.jupi} delayMs={240} />
    </div>
  );
}
