"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Clock,
  Compass,
  LogIn,
  LogOut,
  Map,
  MoreHorizontal,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
  User as UserIcon,
} from "lucide-react";
import type { PublicUser } from "@/lib/types";
import { logoutSession } from "@/lib/auth-client";

interface LeftSidebarProps {
  user: PublicUser;
  isAuthenticated: boolean;
}

const NAV_ITEMS = [
  { href: "/", label: "Discover", icon: Compass },
  { href: "/learning-maps", label: "Learning Maps", icon: Map },
  { href: "/quests", label: "Quests", icon: Trophy, badge: "3" },
  { href: "/activity", label: "Activity", icon: Clock },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function LeftSidebar({ user, isAuthenticated }: LeftSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logoutSession();
      setMenuOpen(false);
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <aside
      aria-label="Profil dan Navigasi"
      className="hidden lg:flex w-[256px] xl:w-[272px] shrink-0 flex-col justify-between border-r border-border-gray bg-pure-white p-5 sticky top-0 h-screen overflow-y-auto no-scrollbar"
    >
      <div className="flex flex-col gap-5">
        {/* Brand Header */}
        <Link
          href="/"
          className="rounded-[18px] bg-primary-indigo text-pure-white p-3.5 border-b-4 border-secondary-coral flex items-center gap-2.5"
        >
          <img
            src="/images/scrolio-mascot.png"
            alt="Scrolio"
            width={38}
            height={38}
            className="w-9 h-9 rounded-full object-cover bg-pure-white border-2 border-mint-accent shrink-0"
          />
          <span className="font-headline font-extrabold text-xl tracking-tight leading-none">
            scrolio.
          </span>
        </Link>

        {/* User Profile Card */}
        <div className="relative">
          <div className="rounded-[18px] border border-border-gray bg-pure-white p-3.5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={user.avatar_url || "/images/scrolio-mascot.png"}
                  alt={user.display_name}
                  width={42}
                  height={42}
                  className="w-10 h-10 rounded-full object-cover border-2 border-primary-soft bg-warm-cream shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-headline font-bold text-sm text-deep-charcoal truncate">
                    {user.display_name}
                  </p>
                  <p className="text-xs text-muted-ink truncate">@{user.username}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Menu profil"
                aria-expanded={menuOpen}
                className="w-8 h-8 rounded-[10px] hover:bg-light-gray text-muted-ink hover:text-deep-charcoal flex items-center justify-center transition-colors shrink-0"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-border-gray/80">
              <div className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-primary-indigo" />
                <span className="font-mono text-xs font-semibold text-deep-charcoal tabular-nums">
                  {user.total_xp.toLocaleString("id-ID")} XP
                </span>
              </div>

              <span className="px-2.5 py-0.5 rounded-full bg-tertiary-soft text-mint-dark text-[11px] font-bold">
                {user.skill_level}
              </span>
            </div>

            {!isAuthenticated && (
              <div className="flex flex-col gap-1.5">
                <Link
                  href="/login"
                  className="w-full py-2 px-3 rounded-[12px] bg-primary-indigo text-pure-white hover:bg-primary-indigo-dark font-headline font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Masuk</span>
                </Link>
                <Link
                  href="/register"
                  className="w-full py-2 px-3 rounded-[12px] bg-primary-soft text-primary-indigo hover:bg-primary-indigo/15 font-headline font-bold text-xs flex items-center justify-center transition-colors"
                >
                  <span>Daftar Akun</span>
                </Link>
              </div>
            )}
          </div>

          {menuOpen && (
            <div className="absolute left-0 mt-2 w-full rounded-[16px] border border-border-gray bg-pure-white shadow-soft p-1.5 z-30 flex flex-col gap-0.5">
              <Link
                href="/settings"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-xs font-medium text-deep-charcoal hover:bg-light-gray transition-colors"
              >
                <UserIcon className="w-3.5 h-3.5 text-muted-ink" />
                <span>Profil</span>
              </Link>
              <Link
                href={user.role === "admin" ? "/admin" : "/admin/login"}
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-xs font-medium text-primary-indigo hover:bg-primary-soft transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Admin Dashboard</span>
              </Link>
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-xs font-medium text-secondary-coral-dark hover:bg-secondary-soft transition-colors text-left"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
                </button>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-xs font-medium text-deep-charcoal hover:bg-light-gray transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5 text-muted-ink" />
                  <span>Login</span>
                </Link>
              )}
            </div>
          )}
        </div>

        {/* Navigation Links */}
        <nav aria-label="Navigasi utama" className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-[14px] font-headline font-bold text-[15px] transition-colors ${
                  isActive
                    ? "bg-primary-soft text-primary-indigo"
                    : "text-muted-ink hover:bg-warm-cream hover:text-deep-charcoal"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`w-[19px] h-[19px] ${
                      isActive ? "text-primary-indigo" : "text-subtle-ink"
                    }`}
                    strokeWidth={isActive ? 2.4 : 2}
                  />
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-secondary-coral text-deep-charcoal font-mono text-[11px] font-semibold inline-flex items-center justify-center tabular-nums">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Admin Portal Shortcut */}
      <div className="mt-6">
        <Link
          href={user.role === "admin" ? "/admin" : "/admin/login"}
          className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-[12px] border border-border-gray text-xs font-semibold text-muted-ink hover:text-primary-indigo hover:border-primary-indigo/40 hover:bg-primary-soft/50 transition-colors"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Admin Dashboard</span>
        </Link>
      </div>
    </aside>
  );
}
