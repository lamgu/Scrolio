"use client";

import { useEffect, useState } from "react";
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
import { canAccessAdmin } from "@/lib/rbac";
import {
  isOfficialMascotSvg,
  resolveMascotAvatar,
} from "@/components/shared/ScrolioMascot";

interface LeftSidebarProps {
  user: PublicUser;
  isAuthenticated: boolean;
  collapsed?: boolean;
  onRequestExpand?: () => void;
}

const NAV_ITEMS = [
  { href: "/", label: "Discover", icon: Compass },
  { href: "/learning-maps", label: "Learning Maps", icon: Map },
  { href: "/quests", label: "Quests", icon: Trophy, badge: "3" },
  { href: "/activity", label: "Activity", icon: Clock },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function LeftSidebar({
  user,
  isAuthenticated,
  collapsed = false,
  onRequestExpand,
}: LeftSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const resolvedAvatar = resolveMascotAvatar(user.avatar_url);
  const avatarIsSvg = isOfficialMascotSvg(resolvedAvatar);

  const showAdminDashboard = isAuthenticated && canAccessAdmin(user.role);

  useEffect(() => {
    if (collapsed) setMenuOpen(false);
  }, [collapsed]);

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
      className={`hidden lg:block relative shrink-0 border-r border-border-gray bg-pure-white sticky top-0 h-screen overflow-hidden transition-[width] duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[width] ${
        collapsed ? "w-[78px]" : "w-[264px] xl:w-[276px]"
      }`}
    >
      {/* LAYER 1: Full Expanded Sidebar (locked inner width prevents text wrapping mid-transition) */}
      <div
        aria-hidden={collapsed}
        className={`w-[264px] xl:w-[276px] h-full p-5 flex flex-col justify-between overflow-y-auto no-scrollbar transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          collapsed
            ? "opacity-0 -translate-x-3 pointer-events-none"
            : "opacity-100 translate-x-0 delay-100"
        }`}
      >
        <div className="flex flex-col gap-5">
          {/* Brand Header */}
          <Link
            href="/"
            className="rounded-[18px] bg-primary-indigo text-pure-white p-3.5 border-b-4 border-secondary-coral flex items-center gap-2.5"
          >
            <div className="w-9 h-9 rounded-full bg-pure-white border-2 border-mint-accent p-1.5 flex items-center justify-center shrink-0">
              <img
                src="/images/Jupi.svg"
                alt="Jupi — Scrolio"
                width={24}
                height={28}
                className="w-full h-full object-contain"
              />
            </div>
            <span className="font-headline font-extrabold text-xl tracking-tight leading-none">
              scrolio.
            </span>
          </Link>

          {/* User Profile Card */}
          <div className="relative">
            <div className="rounded-[18px] border border-border-gray bg-pure-white p-3.5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-full border-2 border-primary-soft bg-pure-white p-1.5 flex items-center justify-center overflow-hidden shrink-0">
                    <img
                      src={resolvedAvatar}
                      alt={user.display_name}
                      width={34}
                      height={34}
                      className={`w-full h-full ${
                        avatarIsSvg ? "object-contain" : "rounded-full object-cover"
                      }`}
                    />
                  </div>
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

            {menuOpen && !collapsed && (
              <div className="absolute left-0 mt-2 w-full rounded-[16px] border border-border-gray bg-pure-white shadow-soft p-1.5 z-30 flex flex-col gap-0.5">
                <Link
                  href="/settings"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-xs font-medium text-deep-charcoal hover:bg-light-gray transition-colors"
                >
                  <UserIcon className="w-3.5 h-3.5 text-muted-ink" />
                  <span>Profil</span>
                </Link>
                {showAdminDashboard && (
                  <Link
                    href="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-xs font-medium text-primary-indigo hover:bg-primary-soft transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Admin Dashboard</span>
                  </Link>
                )}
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
                      className={`w-[19px] h-[19px] shrink-0 ${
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

        {/* Bottom Admin Portal Shortcut (Admin & Super Admin only) */}
        {showAdminDashboard && (
          <div className="mt-6">
            <Link
              href="/admin"
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-[12px] border border-border-gray text-xs font-semibold text-muted-ink hover:text-primary-indigo hover:border-primary-indigo/40 hover:bg-primary-soft/50 transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin Dashboard</span>
            </Link>
          </div>
        )}
      </div>

      {/* LAYER 2: Smooth Compact Icon Rail (cross-fades cleanly without DOM pop) */}
      <div
        aria-hidden={!collapsed}
        className={`absolute inset-0 w-[78px] py-5 px-3 flex flex-col items-center justify-between transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          collapsed
            ? "opacity-100 scale-100 delay-150 pointer-events-auto"
            : "opacity-0 scale-95 pointer-events-none"
        }`}
      >
        <div className="flex flex-col items-center gap-4 w-full">
          <Link
            href="/"
            title="scrolio."
            className="w-11 h-11 rounded-[14px] bg-primary-indigo border-b-4 border-secondary-coral flex items-center justify-center"
          >
            <div className="w-8 h-8 rounded-full bg-pure-white border border-mint-accent p-1 flex items-center justify-center">
              <img
                src="/images/Jupi.svg"
                alt="Jupi — Scrolio"
                width={22}
                height={26}
                className="w-full h-full object-contain"
              />
            </div>
          </Link>

          <button
            type="button"
            onClick={onRequestExpand}
            title={`${user.display_name} • ${user.total_xp.toLocaleString("id-ID")} XP`}
            className="w-11 h-11 rounded-full flex items-center justify-center hover:scale-105 transition-transform"
          >
            <div className="w-10 h-10 rounded-full border-2 border-primary-soft bg-pure-white p-1.5 flex items-center justify-center overflow-hidden">
              <img
                src={resolvedAvatar}
                alt={user.display_name}
                width={34}
                height={34}
                className={`w-full h-full ${
                  avatarIsSvg ? "object-contain" : "rounded-full object-cover"
                }`}
              />
            </div>
          </button>

          <nav aria-label="Navigasi ringkas" className="flex flex-col items-center gap-1.5 w-full pt-1">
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
                  title={item.label}
                  className={`relative w-11 h-11 rounded-[14px] flex items-center justify-center transition-colors ${
                    isActive
                      ? "bg-primary-soft text-primary-indigo"
                      : "text-muted-ink hover:bg-warm-cream hover:text-deep-charcoal"
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 2} />
                  {item.badge && (
                    <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-secondary-coral" />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {showAdminDashboard && (
          <Link
            href="/admin"
            title="Admin Dashboard"
            className="w-11 h-11 rounded-[12px] border border-border-gray text-muted-ink hover:text-primary-indigo hover:border-primary-indigo/40 hover:bg-primary-soft/50 flex items-center justify-center transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
          </Link>
        )}
      </div>
    </aside>
  );
}
