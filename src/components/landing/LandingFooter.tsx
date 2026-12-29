import Link from "next/link";
import { ScrolioLogo } from "@/components/shared/ScrolioLogo";

export function LandingFooter() {
  return (
    <footer className="border-t border-border-gray bg-pure-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 py-6 lg:py-10 flex flex-col sm:flex-row items-center justify-between gap-3.5 sm:gap-6">
        <Link href="/" aria-label="Scrolio Home" className="inline-flex items-center">
          <ScrolioLogo className="h-6 lg:h-7 w-auto" />
        </Link>

        <p className="text-xs font-medium text-muted-ink">
          © {new Date().getFullYear()} Scrolio
        </p>

        <div className="flex items-center gap-5 text-xs font-headline font-bold text-deep-charcoal">
          <Link href="/login" className="hover:text-primary-indigo transition-colors">
            Masuk
          </Link>
          <Link href="/register" className="hover:text-primary-indigo transition-colors">
            Daftar
          </Link>
        </div>
      </div>
    </footer>
  );
}
