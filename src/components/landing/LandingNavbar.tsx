"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

const NAV_LINKS = [
  { href: "#home", label: "Home" },
  { href: "#about", label: "Tentang Kami" },
  { href: "#features", label: "Fitur" },
  { href: "#how-it-works", label: "Cara Kerja" },
  { href: "#faq", label: "FAQ" },
] as const;

export function LandingNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border-gray/80 bg-pure-white/95 backdrop-blur-md">
      <nav
        aria-label="Navigasi Landing Page"
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4"
      >
        {/* Logo */}
        <a
          href="#home"
          className="inline-flex items-center gap-2.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/40 rounded-[12px]"
        >
          <span className="w-9 h-9 rounded-[12px] bg-primary-soft border border-primary-indigo/20 flex items-center justify-center p-1.5">
            <img
              src="/images/Jupi.svg"
              alt="Logo Scrolio"
              width={24}
              height={28}
              className="w-full h-full object-contain"
            />
          </span>
          <span className="font-headline font-extrabold text-xl text-primary-indigo tracking-tight">
            scrolio.
          </span>
        </a>

        {/* Desktop Links */}
        <div className="hidden md:flex items-center gap-6">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-semibold text-muted-ink hover:text-primary-indigo transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/40 rounded-md px-1 py-0.5"
            >
              {item.label}
            </a>
          ))}
        </div>

        {/* Desktop Auth Actions */}
        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          <Link
            href="/login"
            className="px-4 py-2 rounded-[12px] border border-border-gray bg-pure-white hover:bg-light-gray font-headline font-bold text-xs text-deep-charcoal transition-colors"
          >
            Login
          </Link>
          <Link
            href="/register"
            className="px-4 py-2 rounded-[12px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs border-b-2 border-primary-indigo-dark transition-colors"
          >
            Daftar
          </Link>
        </div>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="landing-mobile-menu"
          aria-label={mobileOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
          className="md:hidden w-10 h-10 rounded-[12px] border border-border-gray bg-pure-white hover:bg-light-gray flex items-center justify-center text-deep-charcoal transition-colors"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </nav>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div
          id="landing-mobile-menu"
          className="md:hidden border-t border-border-gray bg-pure-white px-4 py-4 flex flex-col gap-2 shadow-soft"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 rounded-[12px] text-sm font-headline font-bold text-deep-charcoal hover:bg-primary-soft hover:text-primary-indigo transition-colors"
            >
              {item.label}
            </a>
          ))}

          <div className="grid grid-cols-2 gap-2.5 pt-3 mt-1 border-t border-border-gray">
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="py-2.5 px-3 rounded-[12px] border border-border-gray bg-light-gray/60 text-center font-headline font-bold text-xs text-deep-charcoal"
            >
              Login
            </Link>
            <Link
              href="/register"
              onClick={() => setMobileOpen(false)}
              className="py-2.5 px-3 rounded-[12px] bg-primary-indigo text-pure-white text-center font-headline font-bold text-xs border-b-2 border-primary-indigo-dark"
            >
              Daftar
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
