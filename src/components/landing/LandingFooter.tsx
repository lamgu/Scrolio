import Link from "next/link";
import { ScrolioLogo } from "@/components/shared/ScrolioLogo";

export function LandingFooter() {
  return (
    <footer className="border-t border-border-gray bg-light-gray/50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col gap-8">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-8">
          {/* Brand */}
          <div className="max-w-sm flex flex-col gap-3">
            <a href="#home" aria-label="Scrolio Home" className="inline-flex items-center w-fit">
              <ScrolioLogo className="h-8 w-auto" />
            </a>
            <p className="text-xs sm:text-sm text-muted-ink leading-relaxed">
              Platform pembelajaran Critical Thinking dan Public Speaking yang
              mengubah kebiasaan scrolling menjadi aktivitas berpikir bermakna.
            </p>
          </div>

          {/* Navigation */}
          <div className="grid grid-cols-2 gap-8 sm:gap-12 text-xs sm:text-sm">
            <div className="flex flex-col gap-2.5">
              <span className="font-headline font-extrabold text-deep-charcoal">
                Navigasi
              </span>
              <a href="#home" className="text-muted-ink hover:text-primary-indigo">
                Home
              </a>
              <a href="#about" className="text-muted-ink hover:text-primary-indigo">
                Tentang Kami
              </a>
              <a href="#features" className="text-muted-ink hover:text-primary-indigo">
                Fitur
              </a>
              <a href="#how-it-works" className="text-muted-ink hover:text-primary-indigo">
                Cara Kerja
              </a>
              <a href="#faq" className="text-muted-ink hover:text-primary-indigo">
                FAQ
              </a>
            </div>

            <div className="flex flex-col gap-2.5">
              <span className="font-headline font-extrabold text-deep-charcoal">
                Akun
              </span>
              <Link href="/login" className="text-muted-ink hover:text-primary-indigo">
                Login
              </Link>
              <Link href="/register" className="text-muted-ink hover:text-primary-indigo">
                Daftar
              </Link>
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-border-gray flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-ink">
          <p>© {new Date().getFullYear()} Scrolio. All rights reserved.</p>
          <p className="font-medium">Don&apos;t Just Scroll. Think.</p>
        </div>
      </div>
    </footer>
  );
}
