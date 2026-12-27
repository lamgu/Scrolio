"use client";

import { Mascot } from "@/components/shared/AnimatedMascot";

interface AuthCardProps {
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  rightPanel?: React.ReactNode;
}

/**
 * Clean split-screen authentication layout:
 * - Left (desktop): Super-clean Login / Register / Verify card.
 * - Right (desktop): Large showcase panel (defaults to 3 official mascots in `welldone` motion,
 *   or accepts a custom rightPanel such as large Tilo Lottie idle on email verification).
 */
export function AuthCard({
  title,
  children,
  footer,
  rightPanel,
}: AuthCardProps) {
  return (
    <div className="min-h-screen bg-pure-white grid grid-cols-1 lg:grid-cols-2">
      {/* LEFT COLUMN: Super-Clean Auth Card */}
      <div className="flex items-center justify-center p-5 sm:p-8 lg:p-12">
        <div className="w-full max-w-[440px] rounded-[28px] border border-border-gray bg-pure-white shadow-card p-7 sm:p-8 flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <span className="font-headline font-extrabold text-sm text-primary-indigo tracking-tight">
              scrolio.
            </span>
            <h1 className="font-headline font-extrabold text-2xl sm:text-[26px] text-deep-charcoal tracking-tight leading-tight">
              {title}
            </h1>
          </div>

          {children}

          {footer && <div className="pt-1">{footer}</div>}
        </div>
      </div>

      {/* RIGHT COLUMN: Large Visual Showcase (Desktop) */}
      <div className="hidden lg:flex p-6 xl:p-10">
        <div className="relative w-full h-full rounded-[32px] bg-warm-cream border border-border-gray/80 overflow-hidden flex items-center justify-center p-10">
          {/* Subtle ambient Scrolio accent blobs */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-primary-indigo/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-secondary-coral/15 blur-3xl"
          />

          <div className="relative z-10 flex items-center justify-center w-full h-full">
            {rightPanel ? (
              rightPanel
            ) : (
              <div className="flex items-end justify-center gap-6 xl:gap-8">
                <Mascot
                  name="tilo"
                  motion="welldone"
                  delayMs={0}
                  alt="Tilo"
                  className="h-44 xl:h-52 w-auto drop-shadow-sm"
                />
                <Mascot
                  name="bibi"
                  motion="welldone"
                  delayMs={160}
                  alt="Bibi"
                  className="w-44 xl:w-52 h-auto pb-2 drop-shadow-sm"
                />
                <Mascot
                  name="jupi"
                  motion="welldone"
                  delayMs={320}
                  alt="Jupi"
                  className="h-40 xl:h-48 w-auto drop-shadow-sm"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
