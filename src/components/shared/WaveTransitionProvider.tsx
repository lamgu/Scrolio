"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";

type WavePhase = "idle" | "primed" | "covering" | "covered" | "opening";

interface WaveTransitionContextValue {
  triggerWaveNavigate: (href: string) => void;
  isTransitioning: boolean;
}

const WaveTransitionContext = createContext<WaveTransitionContextValue>({
  triggerWaveNavigate: () => {},
  isTransitioning: false,
});

export function useWaveTransition() {
  return useContext(WaveTransitionContext);
}

const WAVE_LAYERS = [
  { color: "#6258D9", coverDelay: 0, openDelay: 180 }, // Primary Indigo
  { color: "#FF826E", coverDelay: 75, openDelay: 120 }, // Secondary Coral
  { color: "#F5D66E", coverDelay: 150, openDelay: 60 }, // Soft Yellow
  { color: "#AEE5CE", coverDelay: 225, openDelay: 0 }, // Mint Accent
];

export function WaveTransitionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const [phase, setPhase] = useState<WavePhase>("idle");
  const targetPathRef = useRef<string | null>(null);
  const timersRef = useRef<number[]>([]);

  function clearTimers() {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }

  const startOpening = useCallback(() => {
    setPhase("opening");
    const doneTimer = window.setTimeout(() => {
      setPhase("idle");
      targetPathRef.current = null;
    }, 780);
    timersRef.current.push(doneTimer);
  }, []);

  // Once the route finishes switching while screen is covered, open the wave to reveal the new page
  useEffect(() => {
    if (phase !== "covered") return;
    if (targetPathRef.current && pathname === targetPathRef.current) {
      const revealTimer = window.setTimeout(() => {
        startOpening();
      }, 120);
      timersRef.current.push(revealTimer);
    }
  }, [pathname, phase, startOpening]);

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const triggerWaveNavigate = useCallback(
    (href: string) => {
      if (phase !== "idle") return;
      clearTimers();
      targetPathRef.current = href;
      setPhase("primed");

      // Prefetch immediately so new page is ready when wave covers the screen
      router.prefetch(href);

      // Start expanding from scale(0) -> scale(1) on the next paint frame so CSS transition plays cleanly
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setPhase("covering");
        });
      });

      // Navigate once the 4 waves have fully covered the viewport
      const navTimer = window.setTimeout(() => {
        setPhase("covered");
        router.push(href);

        // Safety fallback so wave always opens even if navigating to same path or slow load
        const safetyTimer = window.setTimeout(() => {
          setPhase((current) => {
            if (current === "covered") {
              startOpening();
            }
            return current;
          });
        }, 900);
        timersRef.current.push(safetyTimer);
      }, 720);

      timersRef.current.push(navTimer);
    },
    [phase, router, startOpening]
  );

  const isVisible = phase !== "idle";
  const isExpanded = phase === "covering" || phase === "covered";

  return (
    <WaveTransitionContext.Provider
      value={{ triggerWaveNavigate, isTransitioning: isVisible }}
    >
      {children}

      {/* Fullscreen Concentric Scrolio Brand Wave Transition */}
      {isVisible && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[120] pointer-events-none flex items-center justify-center overflow-hidden"
        >
          {WAVE_LAYERS.map((layer, idx) => (
            <span
              key={layer.color}
              className="absolute rounded-full will-change-transform"
              style={{
                width: "165vmax",
                height: "165vmax",
                backgroundColor: layer.color,
                transform: isExpanded ? "scale3d(1, 1, 1)" : "scale3d(0, 0, 1)",
                transitionProperty: "transform",
                transitionDuration: isExpanded ? "620ms" : "560ms",
                transitionTimingFunction: isExpanded
                  ? "cubic-bezier(0.22, 1, 0.36, 1)"
                  : "cubic-bezier(0.64, 0, 0.78, 0)",
                transitionDelay: `${
                  isExpanded ? layer.coverDelay : layer.openDelay
                }ms`,
                zIndex: idx + 1,
              }}
            />
          ))}

          {/* Center Scrolio Mascot Badge while Wave Covers Screen */}
          <div
            className="relative z-10 flex flex-col items-center gap-2 transition-all duration-300"
            style={{
              opacity: phase === "covered" ? 1 : 0,
              transform: phase === "covered" ? "scale(1)" : "scale(0.8)",
            }}
          >
            <div className="w-16 h-16 rounded-full bg-pure-white p-3 shadow-lg border-2 border-primary-indigo/20 flex items-center justify-center">
              <img
                src="/images/Jupi.svg"
                alt="Jupi — Scrolio"
                width={36}
                height={42}
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </WaveTransitionContext.Provider>
  );
}
