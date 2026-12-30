"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Home, LogIn, RefreshCw } from "lucide-react";
import { ScrolioLogo } from "@/components/shared/ScrolioLogo";
import { useLanguage } from "@/components/shared/LanguageProvider";

export type StatusAlertVariant = "404" | "403" | "401" | "500" | "maintenance";

interface StatusAlertPageProps {
  variant?: StatusAlertVariant;
  code?: string;
  title?: string;
  message?: string;
  onRetry?: () => void;
  homeHref?: string;
}

const PRESETS: Record<
  StatusAlertVariant,
  {
    code: string;
    codeColorClass: string;
    badgeBgClass: string;
    titleId: string;
    titleEn: string;
    messageId: string;
    messageEn: string;
  }
> = {
  "404": {
    code: "404",
    codeColorClass: "text-secondary-coral",
    badgeBgClass: "bg-secondary-soft text-secondary-coral-dark",
    titleId: "Halaman Tidak Ditemukan",
    titleEn: "Page Not Found",
    messageId:
      "URL yang kamu buka tidak ditemukan atau halamannya sudah dipindahkan.",
    messageEn:
      "The URL you opened couldn't be found or the page has been moved.",
  },
  "403": {
    code: "403",
    codeColorClass: "text-secondary-coral",
    badgeBgClass: "bg-secondary-soft text-secondary-coral-dark",
    titleId: "Akses Ditolak",
    titleEn: "Access Denied",
    messageId: "Kamu tidak memiliki izin untuk membuka halaman ini.",
    messageEn: "You don't have permission to view this page.",
  },
  "401": {
    code: "401",
    codeColorClass: "text-primary-indigo",
    badgeBgClass: "bg-primary-soft text-primary-indigo",
    titleId: "Masuk Terlebih Dahulu",
    titleEn: "Sign In Required",
    messageId: "Silakan masuk ke akun Scrolio kamu untuk mengakses halaman ini.",
    messageEn: "Please sign in to your Scrolio account to access this page.",
  },
  "500": {
    code: "500",
    codeColorClass: "text-secondary-coral",
    badgeBgClass: "bg-secondary-soft text-secondary-coral-dark",
    titleId: "Terjadi Kesalahan",
    titleEn: "Something Went Wrong",
    messageId:
      "Ada kendala sementara saat memuat halaman ini. Coba muat ulang sebentar ya.",
    messageEn:
      "We hit a temporary issue while loading this page. Please try again.",
  },
  maintenance: {
    code: "503",
    codeColorClass: "text-primary-indigo",
    badgeBgClass: "bg-warm-cream text-deep-charcoal",
    titleId: "Sedang Dalam Perbaikan",
    titleEn: "Under Maintenance",
    messageId:
      "Scrolio sedang diperbarui sebentar. Silakan kembali beberapa saat lagi.",
    messageEn:
      "Scrolio is being updated right now. Please come back in a moment.",
  },
};

export function StatusAlertPage({
  variant = "404",
  code,
  title,
  message,
  onRetry,
  homeHref = "/",
}: StatusAlertPageProps) {
  const router = useRouter();
  const { tr } = useLanguage();
  const preset = PRESETS[variant];

  const resolvedCode = code ?? preset.code;
  const resolvedTitle = title ?? tr(preset.titleId, preset.titleEn);
  const resolvedMessage = message ?? tr(preset.messageId, preset.messageEn);

  return (
    <div className="relative min-h-[100svh] w-full bg-pure-white overflow-hidden flex flex-col">
      {/* Subtle Top Brand Bar */}
      <header className="relative z-20 w-full max-w-6xl mx-auto px-5 sm:px-8 pt-6 sm:pt-8 flex items-center justify-between">
        <Link
          href={homeHref}
          aria-label="Scrolio Home"
          className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/40 rounded-[12px]"
        >
          <ScrolioLogo className="h-7 sm:h-8 w-auto" />
        </Link>
      </header>

      {/* Centered Warning Content */}
      <main className="relative z-10 flex-1 w-full max-w-xl mx-auto px-5 sm:px-8 flex flex-col items-center justify-center text-center pb-36 sm:pb-48 lg:pb-52">
        <span
          className={`font-headline font-extrabold text-[76px] sm:text-[104px] lg:text-[124px] leading-none tracking-tight select-none ${preset.codeColorClass}`}
        >
          {resolvedCode}
        </span>

        <h1 className="font-headline font-extrabold text-2xl sm:text-3xl lg:text-4xl text-deep-charcoal tracking-tight mt-2">
          {resolvedTitle}
        </h1>

        <p className="text-sm sm:text-base text-muted-ink leading-relaxed max-w-md mt-2.5">
          {resolvedMessage}
        </p>

        {/* Contextual Actions */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          {variant === "500" && onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-[16px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-sm border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft transition-all"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{tr("Coba Lagi", "Try Again")}</span>
            </button>
          ) : variant === "401" ? (
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-[16px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-sm border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft transition-all"
            >
              <LogIn className="w-4 h-4" />
              <span>{tr("Masuk", "Sign In")}</span>
            </Link>
          ) : (
            <Link
              href={homeHref}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-[16px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-sm border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft transition-all"
            >
              <Home className="w-4 h-4" />
              <span>{tr("Kembali ke Beranda", "Back to Home")}</span>
            </Link>
          )}

          {variant === "500" ? (
            <Link
              href={homeHref}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-[16px] border border-border-gray bg-pure-white hover:bg-warm-cream text-deep-charcoal font-headline font-bold text-sm transition-colors"
            >
              <Home className="w-4 h-4 text-muted-ink" />
              <span>{tr("Beranda", "Home")}</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => router.back()}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-[16px] border border-border-gray bg-pure-white hover:bg-warm-cream text-deep-charcoal font-headline font-bold text-sm transition-colors"
            >
              <ArrowLeft className="w-4 h-4 text-muted-ink" />
              <span>{tr("Sebelumnya", "Go Back")}</span>
            </button>
          )}
        </div>
      </main>

      {/* Bottom Peeking / Cropped Bibi_404 — positioned near center, slightly right, eyes mirrored to gaze up-left at center warning */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-[57%] sm:left-[58%] lg:left-[59%] -translate-x-1/2 translate-y-[34%] sm:translate-y-[36%] z-0 select-none"
      >
        {/* Soft warm glow behind Bibi */}
        <div className="absolute inset-x-6 top-4 bottom-8 rounded-full bg-secondary-coral/15 blur-3xl" />

        <div className="scrolio-mascot-anim scrolio-bibi-idle">
          <img
            src="/images/bibi-404.svg"
            alt=""
            width={143}
            height={92}
            draggable={false}
            className="w-[270px] sm:w-[350px] lg:w-[430px] max-w-[78vw] h-auto block -scale-x-100 drop-shadow-sm"
          />
        </div>
      </div>
    </div>
  );
}
