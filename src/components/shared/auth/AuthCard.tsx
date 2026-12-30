"use client";

import Link from "next/link";
import { ScrolioLogo } from "@/components/shared/ScrolioLogo";

interface AuthCardProps {
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  rightPanel?: React.ReactNode;
}

/**
 * Clean, borderless split-screen authentication layout:
 * - Desktop (`lg+`): Seamless borderless form on the left, crisp square `Background_Newyear.svg`
 *   artwork on the right (or custom `rightPanel` such as Tilo Lottie during email verification).
 * - Mobile (`< lg`): Top `Background_Newyear.svg` artwork kept largely uncropped, with the
 *   borderless white form sheet tucking gently over the lower edge of the illustration.
 */
export function AuthCard({
  title,
  children,
  footer,
  rightPanel,
}: AuthCardProps) {
  return (
    <div className="min-h-screen bg-pure-white flex flex-col lg:grid lg:grid-cols-2">
      {/* VISUAL PANEL — Top hero banner on mobile, crisp right showcase on desktop */}
      <div className="order-1 lg:order-2 lg:flex lg:items-center lg:justify-center lg:p-6 xl:p-10">
        {rightPanel ? (
          <div className="relative w-full h-[270px] sm:h-[310px] lg:h-full lg:min-h-[560px] lg:rounded-[32px] bg-warm-cream overflow-hidden flex items-center justify-center px-6 pt-6 pb-14 lg:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-primary-indigo/10 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-secondary-coral/15 blur-3xl"
            />
            <div className="relative z-10 flex items-center justify-center w-full h-full">
              {rightPanel}
            </div>
          </div>
        ) : (
          <div className="w-full bg-[#FFAEA1] lg:bg-transparent flex items-center justify-center overflow-hidden">
            <div className="w-full max-w-[440px] lg:max-w-[min(100%,calc(100vh-4.5rem))] aspect-square lg:rounded-[32px] overflow-hidden flex items-center justify-center">
              <img
                src="/images/background-newyear.svg"
                alt="Have you ever heard New Year New Me — Scrolio"
                width={393}
                height={393}
                draggable={false}
                className="w-full h-full object-cover select-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* FORM COLUMN — Gentle bottom-edge overlap on mobile so artwork isn't cropped; borderless on desktop */}
      <div className="order-2 lg:order-1 relative z-10 -mt-10 sm:-mt-12 lg:mt-0 flex-1 bg-pure-white rounded-t-[36px] lg:rounded-none px-6 pt-8 pb-10 sm:px-8 lg:p-12 flex items-start lg:items-center justify-center">
        <div className="w-full max-w-[410px] flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Link href="/" aria-label="Scrolio Home" className="w-fit">
              <ScrolioLogo className="h-8 w-auto" />
            </Link>
            <h1 className="font-headline font-extrabold text-2xl sm:text-[26px] text-deep-charcoal tracking-tight leading-tight">
              {title}
            </h1>
          </div>

          {children}

          {footer && <div className="pt-1">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
