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
import { JupiLoader } from "@/components/shared/JupiLoader";

type WavePhase = "idle" | "primed" | "covering" | "covered" | "opening";

interface WaveTransitionContextValue {
  triggerWaveNavigate: (href: string) => void;
  triggerWavePreview: (holdMs?: number) => void;
  isTransitioning: boolean;
}

const WaveTransitionContext = createContext<WaveTransitionContextValue>({
  triggerWaveNavigate: () => {},
  triggerWavePreview: () => {},
  isTransitioning: false,
});

export function useWaveTransition() {
  return useContext(WaveTransitionContext);
}

/**
 * Expanding wave circles use ONLY the Coral/Red (Bibi) and Yellow (Tilo) mascot colors.
 * Purple/Indigo is intentionally excluded so Jupi's purple loading animation pops cleanly in the center.
 */
const WAVE_LAYERS = [
  { color: "#FF826E", coverDelay: 0, openDelay: 120 }, // Mascot Coral / Red (Bibi)
  { color: "#F5D66E", coverDelay: 120, openDelay: 0 }, // Mascot Soft Yellow (Tilo)
];

function normalizePathname(href: string): string {
  try {
    const base =
      typeof window !== "undefined"
        ? window.location.origin
        : "http://localhost";
    const parsed = new URL(href, base);
    return parsed.pathname.replace(/\/+$/, "") || "/";
  } catch {
    return href.split("?")[0].split("#")[0].replace(/\/+$/, "") || "/";
  }
}

export function WaveTransitionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const [phase, setPhase] = useState<WavePhase>("idle");
  const [navLoading, setNavLoading] = useState(false);

  const phaseRef = useRef<WavePhase>("idle");
  const targetPathRef = useRef<string | null>(null);
  const hasArrivedRef = useRef(false);
  const minHoldMetRef = useRef(false);
  const isOpeningRef = useRef(false);

  const timersRef = useRef<number[]>([]);
  const navDelayTimerRef = useRef<number | null>(null);
  const navSafetyTimerRef = useRef<number | null>(null);
  const domObserverRef = useRef<MutationObserver | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const clearDomObserver = useCallback(() => {
    if (domObserverRef.current) {
      domObserverRef.current.disconnect();
      domObserverRef.current = null;
    }
  }, []);

  const clearWaveTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    clearDomObserver();
  }, [clearDomObserver]);

  const clearNavTimers = useCallback(() => {
    if (navDelayTimerRef.current !== null) {
      window.clearTimeout(navDelayTimerRef.current);
      navDelayTimerRef.current = null;
    }
    if (navSafetyTimerRef.current !== null) {
      window.clearTimeout(navSafetyTimerRef.current);
      navSafetyTimerRef.current = null;
    }
  }, []);

  const startOpening = useCallback(() => {
    if (isOpeningRef.current) return;
    isOpeningRef.current = true;
    clearWaveTimers();

    // Wait 2 animation frames + short settle so the newly mounted destination page has painted cleanly
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const settleTimer = window.setTimeout(() => {
          setPhase("opening");
          const doneTimer = window.setTimeout(() => {
            setPhase("idle");
            targetPathRef.current = null;
            hasArrivedRef.current = false;
            minHoldMetRef.current = false;
            isOpeningRef.current = false;
          }, 720);
          timersRef.current.push(doneTimer);
        }, 160);
        timersRef.current.push(settleTimer);
      });
    });
  }, [clearWaveTimers]);

  const tryFinishWave = useCallback(() => {
    if (
      phaseRef.current !== "covered" ||
      !hasArrivedRef.current ||
      !minHoldMetRef.current ||
      isOpeningRef.current
    ) {
      return;
    }

    // If Next.js switched pathname early to show a Suspense loading.tsx boundary,
    // keep the wave covered with JupiLoader until the real destination page mounts!
    const routeStillLoading = Boolean(
      document.querySelector('[data-scrolio-route-loading="true"]')
    );
    if (routeStillLoading) {
      if (!domObserverRef.current) {
        const observer = new MutationObserver(() => {
          if (!document.querySelector('[data-scrolio-route-loading="true"]')) {
            clearDomObserver();
            startOpening();
          }
        });
        observer.observe(document.body, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ["data-scrolio-route-loading"],
        });
        domObserverRef.current = observer;
      }
      return;
    }

    startOpening();
  }, [clearDomObserver, startOpening]);

  // Monitor actual route changes:
  // 1) Clear general page navigation loader whenever pathname updates.
  // 2) Only unlock the wave reveal AFTER pathname actually matches the destination route!
  useEffect(() => {
    clearNavTimers();
    setNavLoading(false);

    const normalizedCurrent = normalizePathname(pathname);
    if (
      targetPathRef.current &&
      normalizedCurrent === targetPathRef.current
    ) {
      hasArrivedRef.current = true;
      tryFinishWave();
    }
  }, [pathname, clearNavTimers, tryFinishWave]);

  // Global internal <Link> navigation detector:
  // Shows JupiLoader smoothly when moving between pages if the transition takes >120ms.
  useEffect(() => {
    function handleDocumentClick(e: MouseEvent) {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      // If wave transition is active, let the wave overlay handle it
      if (phaseRef.current !== "idle") return;

      const targetEl = e.target as HTMLElement | null;
      const anchor = targetEl?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;

      if (
        anchor.target === "_blank" ||
        anchor.hasAttribute("download") ||
        anchor.getAttribute("rel")?.includes("external")
      ) {
        return;
      }

      const rawHref = anchor.getAttribute("href");
      if (
        !rawHref ||
        rawHref.startsWith("#") ||
        rawHref.startsWith("mailto:") ||
        rawHref.startsWith("tel:")
      ) {
        return;
      }

      try {
        const destUrl = new URL(anchor.href, window.location.origin);
        if (destUrl.origin !== window.location.origin) return;

        const destPath = destUrl.pathname.replace(/\/+$/, "") || "/";
        const currentPath =
          window.location.pathname.replace(/\/+$/, "") || "/";
        // Same pathname (e.g. query/hash change only) — skip fullscreen loader
        if (destPath === currentPath) return;

        clearNavTimers();
        // Slight delay avoids flicker on instant client-cached transitions
        navDelayTimerRef.current = window.setTimeout(() => {
          if (phaseRef.current === "idle") {
            setNavLoading(true);
          }
        }, 120);

        // Generous safety valve so loader can never get stuck on aborted navigation
        navSafetyTimerRef.current = window.setTimeout(() => {
          setNavLoading(false);
        }, 15000);
      } catch {
        // Ignore malformed hrefs
      }
    }

    function handlePopState() {
      clearNavTimers();
      setNavLoading(false);
    }

    document.addEventListener("click", handleDocumentClick, false);
    window.addEventListener("popstate", handlePopState);
    return () => {
      document.removeEventListener("click", handleDocumentClick, false);
      window.removeEventListener("popstate", handlePopState);
    };
  }, [clearNavTimers]);

  useEffect(() => {
    return () => {
      clearWaveTimers();
      clearNavTimers();
    };
  }, [clearWaveTimers, clearNavTimers]);

  const triggerWaveNavigate = useCallback(
    (href: string) => {
      if (phaseRef.current !== "idle") return;

      clearWaveTimers();
      clearNavTimers();
      setNavLoading(false);

      const normalizedTarget = normalizePathname(href);
      const normalizedCurrent = normalizePathname(pathname);
      const isSamePath = normalizedTarget === normalizedCurrent;

      targetPathRef.current = normalizedTarget;
      hasArrivedRef.current = isSamePath;
      minHoldMetRef.current = false;
      isOpeningRef.current = false;

      setPhase("primed");
      phaseRef.current = "primed";

      // Prefetch target route immediately while wave expands
      router.prefetch(href);

      // Expand Coral & Yellow circles cleanly on the next paint frame
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setPhase("covering");
          phaseRef.current = "covering";
        });
      });

      // Once Coral & Yellow circles completely cover the screen, show JupiLoader and navigate
      const coverDoneTimer = window.setTimeout(() => {
        setPhase("covered");
        phaseRef.current = "covered";

        if (!isSamePath) {
          router.push(href);
        }

        // Minimum pleasant Jupi loading beat so fast cached transitions still look smooth
        const minHoldTimer = window.setTimeout(() => {
          minHoldMetRef.current = true;
          // Re-check current location in case route already switched synchronously
          if (
            targetPathRef.current &&
            normalizePathname(window.location.pathname) ===
              targetPathRef.current
          ) {
            hasArrivedRef.current = true;
          }
          tryFinishWave();
        }, 380);
        timersRef.current.push(minHoldTimer);

        // Long emergency fallback (18s) so wave NEVER opens prematurely during real page loads,
        // while still preventing an infinite lock if a route fails to load.
        const emergencyTimer = window.setTimeout(() => {
          if (phaseRef.current === "covered" && !isOpeningRef.current) {
            startOpening();
          }
        }, 18000);
        timersRef.current.push(emergencyTimer);
      }, 620);

      timersRef.current.push(coverDoneTimer);
    },
    [
      pathname,
      router,
      clearWaveTimers,
      clearNavTimers,
      tryFinishWave,
      startOpening,
    ]
  );

  const triggerWavePreview = useCallback(
    (holdMs = 1150) => {
      if (phaseRef.current !== "idle") return;

      clearWaveTimers();
      clearNavTimers();
      setNavLoading(false);

      targetPathRef.current = null;
      hasArrivedRef.current = true;
      minHoldMetRef.current = false;
      isOpeningRef.current = false;

      setPhase("primed");
      phaseRef.current = "primed";

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setPhase("covering");
          phaseRef.current = "covering";
        });
      });

      const coverDoneTimer = window.setTimeout(() => {
        setPhase("covered");
        phaseRef.current = "covered";

        const releaseTimer = window.setTimeout(() => {
          minHoldMetRef.current = true;
          startOpening();
        }, Math.max(450, holdMs));
        timersRef.current.push(releaseTimer);
      }, 620);

      timersRef.current.push(coverDoneTimer);
    },
    [clearWaveTimers, clearNavTimers, startOpening]
  );

  const isWaveVisible = phase !== "idle";
  const isWaveExpanded = phase === "covering" || phase === "covered";
  const showWaveLoader = phase === "covered";

  return (
    <WaveTransitionContext.Provider
      value={{ triggerWaveNavigate, triggerWavePreview, isTransitioning: isWaveVisible }}
    >
      {children}

      {/* Global Page-to-Page Navigation Jupi Loading Overlay */}
      {navLoading && !isWaveVisible && (
        <div
          aria-live="polite"
          aria-busy="true"
          className="fixed inset-0 z-[110] bg-pure-white/92 backdrop-blur-[2px] flex items-center justify-center animate-in fade-in duration-150"
        >
          <JupiLoader size="lg" />
        </div>
      )}

      {/* Fullscreen Concentric Mascot Wave Transition (Coral/Red + Yellow ONLY) */}
      {isWaveVisible && (
        <div
          aria-hidden={!showWaveLoader}
          aria-busy={showWaveLoader}
          className="fixed inset-0 z-[120] pointer-events-auto flex items-center justify-center overflow-hidden"
        >
          {WAVE_LAYERS.map((layer, idx) => (
            <span
              key={layer.color}
              className="absolute rounded-full will-change-transform pointer-events-none"
              style={{
                width: "165vmax",
                height: "165vmax",
                backgroundColor: layer.color,
                transform: isWaveExpanded
                  ? "scale3d(1, 1, 1)"
                  : "scale3d(0, 0, 1)",
                transitionProperty: "transform",
                transitionDuration: isWaveExpanded ? "580ms" : "520ms",
                transitionTimingFunction: isWaveExpanded
                  ? "cubic-bezier(0.22, 1, 0.36, 1)"
                  : "cubic-bezier(0.64, 0, 0.78, 0)",
                transitionDelay: `${
                  isWaveExpanded ? layer.coverDelay : layer.openDelay
                }ms`,
                zIndex: idx + 1,
              }}
            />
          ))}

          {/* Centered Jupi Loading Lottie on Crisp White Badge while Destination Page Loads */}
          <div
            className="relative z-10 flex flex-col items-center justify-center transition-all duration-300 ease-out"
            style={{
              opacity: showWaveLoader ? 1 : 0,
              transform: showWaveLoader ? "scale(1)" : "scale(0.82)",
            }}
          >
            <div className="w-36 h-36 sm:w-40 sm:h-40 rounded-full bg-pure-white shadow-[0_24px_60px_rgba(41,40,61,0.16)] flex items-center justify-center p-2">
              {showWaveLoader && <JupiLoader size="lg" />}
            </div>
          </div>
        </div>
      )}
    </WaveTransitionContext.Provider>
  );
}
