"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  Clock,
  Compass,
  LogIn,
  LogOut,
  Map,
  MoreHorizontal,
  Settings,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import type { PublicUser } from "@/lib/types";
import { logoutSession } from "@/lib/auth-client";
import { canAccessAdmin } from "@/lib/rbac";
import { ScrolioLogo } from "@/components/shared/ScrolioLogo";
import { XpIcon } from "@/components/shared/XpIcon";
import {
  isOfficialMascotSvg,
  resolveMascotAvatar,
} from "@/components/shared/ScrolioMascot";
import { getNextRankConfig, getRankConfig } from "@/lib/rank-config";
import { RankBadge } from "@/components/rank/RankBadge";
import { useLanguage } from "@/components/shared/LanguageProvider";
import { getLocaleCode } from "@/lib/i18n";

interface LeftSidebarProps {
  user: PublicUser;
  isAuthenticated: boolean;
  collapsed?: boolean;
  onRequestExpand?: () => void;
}

const NAV_ITEMS: {
  href: string;
  label: string;
  icon: typeof Compass;
  badge?: string;
}[] = [
  { href: "/", label: "Discover", icon: Compass },
  { href: "/learning-maps", label: "Learning Maps", icon: Map },
  { href: "/level", label: "Level", icon: Award },
  { href: "/how-to-play", label: "How to Play", icon: BookOpen },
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
  const { lang, t } = useLanguage();
  const locale = getLocaleCode(lang);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [displayedXp, setDisplayedXp] = useState<number>(user.total_xp);
  const [xpGainPop, setXpGainPop] = useState<number | null>(null);
  const [barPulsing, setBarPulsing] = useState(false);

  const profileBarRef = useRef<HTMLDivElement | null>(null);
  const displayedXpRef = useRef<number>(user.total_xp);
  const animatingXpRef = useRef(false);

  const resolvedAvatar = resolveMascotAvatar(user.avatar_url);
  const avatarIsSvg = isOfficialMascotSvg(resolvedAvatar);
  const currentRank = getRankConfig(user.skill_level);
  const nextRank = getNextRankConfig(currentRank.id);
  const nextTotalTargetXp = nextRank ? nextRank.minXpPerMap * 3 : 0;
  const xpBarPercent = nextTotalTargetXp
    ? Math.min(100, Math.round((displayedXp / nextTotalTargetXp) * 100))
    : 100;

  const showAdminDashboard = isAuthenticated && canAccessAdmin(user.role);

  useEffect(() => {
    if (!animatingXpRef.current) {
      setDisplayedXp(user.total_xp);
      displayedXpRef.current = user.total_xp;
    }
  }, [user.total_xp]);

  useEffect(() => {
    if (collapsed) setMenuOpen(false);
  }, [collapsed]);

  // Listen for Daily Quest XP claim event -> animate glowing EXP orbs into the profile bar + count-up!
  useEffect(() => {
    let rafId = 0;
    const timers: number[] = [];

    function spawnFlyingOrbs(fromRect: {
      left: number;
      top: number;
      width: number;
      height: number;
    }) {
      const targetEl = profileBarRef.current;
      if (!targetEl) return;
      const toRect = targetEl.getBoundingClientRect();
      if (toRect.width === 0 && toRect.height === 0) return;

      const startX = fromRect.left + fromRect.width / 2;
      const startY = fromRect.top + fromRect.height / 2;
      const endX = toRect.left + Math.min(toRect.width * 0.65, toRect.width - 8);
      const endY = toRect.top + toRect.height / 2;

      const orbColors = ["#F5D66E", "#FF826E", "#6258D9"];

      orbColors.forEach((color, idx) => {
        const orb = document.createElement("div");
        orb.style.position = "fixed";
        orb.style.left = "0px";
        orb.style.top = "0px";
        orb.style.width = "12px";
        orb.style.height = "12px";
        orb.style.borderRadius = "9999px";
        orb.style.background = color;
        orb.style.border = "2px solid #FFFFFF";
        orb.style.boxShadow = `0 0 12px ${color}`;
        orb.style.pointerEvents = "none";
        orb.style.zIndex = "9999";
        orb.style.willChange = "transform, opacity";
        document.body.appendChild(orb);

        const midX = (startX + endX) / 2;
        const midY = Math.min(startY, endY) - 48 - idx * 14;

        const anim = orb.animate(
          [
            {
              transform: `translate3d(${startX - 6}px, ${startY - 6}px, 0) scale(0.7)`,
              opacity: 0.95,
            },
            {
              transform: `translate3d(${midX - 6}px, ${midY - 6}px, 0) scale(1.25)`,
              opacity: 1,
              offset: 0.52,
            },
            {
              transform: `translate3d(${endX - 6}px, ${endY - 6}px, 0) scale(0.5)`,
              opacity: 0,
            },
          ],
          {
            duration: 620,
            delay: idx * 85,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            fill: "forwards",
          }
        );

        anim.onfinish = () => orb.remove();
        anim.oncancel = () => orb.remove();
      });
    }

    function handleXpGained(event: Event) {
      const custom = event as CustomEvent<{
        xpAdded?: number;
        preview?: boolean;
        fromRect?: {
          left: number;
          top: number;
          width: number;
          height: number;
        } | null;
      }>;
      const xpAdded = Math.max(0, Number(custom.detail?.xpAdded || 0));
      if (xpAdded <= 0) return;
      const isPreview = Boolean(custom.detail?.preview);

      if (custom.detail?.fromRect) {
        spawnFlyingOrbs(custom.detail.fromRect);
      }

      const startXp = displayedXpRef.current;
      const targetXp = startXp + xpAdded;
      animatingXpRef.current = true;

      const landTimer = window.setTimeout(() => {
        setBarPulsing(true);
        setXpGainPop(xpAdded);

        const durationMs = 680;
        const t0 = performance.now();
        function tick(now: number) {
          const p = Math.min(1, (now - t0) / durationMs);
          const eased = 1 - Math.pow(1 - p, 3);
          const val = Math.round(startXp + (targetXp - startXp) * eased);
          displayedXpRef.current = val;
          setDisplayedXp(val);
          if (p < 1) {
            rafId = window.requestAnimationFrame(tick);
          } else {
            displayedXpRef.current = targetXp;
            setDisplayedXp(targetXp);
            animatingXpRef.current = false;
            if (isPreview) {
              const restoreTimer = window.setTimeout(() => {
                displayedXpRef.current = startXp;
                setDisplayedXp(startXp);
              }, 1600);
              timers.push(restoreTimer);
            }
          }
        }
        rafId = window.requestAnimationFrame(tick);

        const pulseOffTimer = window.setTimeout(() => setBarPulsing(false), 900);
        const popOffTimer = window.setTimeout(() => setXpGainPop(null), 1500);
        timers.push(pulseOffTimer, popOffTimer);
      }, custom.detail?.fromRect ? 420 : 40);

      timers.push(landTimer);
    }

    window.addEventListener("scrolio:xp-gained", handleXpGained);
    return () => {
      window.removeEventListener("scrolio:xp-gained", handleXpGained);
      if (rafId) window.cancelAnimationFrame(rafId);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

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
            aria-label="Scrolio Home"
            className="rounded-[18px] bg-pure-white px-4 py-3 border border-border-gray hover:border-primary-indigo/35 transition-colors flex items-center justify-center shadow-xs"
          >
            <ScrolioLogo className="h-8 w-auto" />
          </Link>

          {/* User Profile Card */}
          <div className="relative">
            <div className="rounded-[18px] border border-border-gray hover:border-primary-indigo/35 bg-pure-white p-3.5 flex flex-col gap-3 transition-colors">
              <div className="flex items-center justify-between gap-2">
                <Link
                  href="/profile"
                  className="flex items-center gap-2.5 min-w-0 flex-1 group"
                >
                  <div className="w-10 h-10 rounded-full border-2 border-primary-soft group-hover:border-primary-indigo/50 bg-pure-white p-1.5 flex items-center justify-center overflow-hidden shrink-0 transition-colors">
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
                    <p className="font-headline font-bold text-sm text-deep-charcoal group-hover:text-primary-indigo truncate transition-colors">
                      {user.display_name}
                    </p>
                    <p className="text-xs text-muted-ink truncate">@{user.username}</p>
                  </div>
                </Link>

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

              <div className="flex flex-col gap-2 pt-2 border-t border-border-gray/80">
                <div className="flex items-center justify-between gap-2">
                  <div className="relative inline-flex items-center gap-1.5">
                    <XpIcon
                      className={`w-4 h-4 transition-transform duration-300 ${
                        barPulsing ? "scale-125" : ""
                      }`}
                    />
                    <span className="font-mono text-xs font-bold text-deep-charcoal tabular-nums">
                      {displayedXp.toLocaleString(locale)} XP
                    </span>
                    {xpGainPop !== null && (
                      <span className="ml-1 px-1.5 py-0.5 rounded-full bg-primary-indigo text-pure-white font-mono text-[10px] font-extrabold leading-none animate-reward-pop">
                        +{xpGainPop}
                      </span>
                    )}
                  </div>

                  <Link
                    href="/level"
                    title={`${currentRank.name} · Level ${currentRank.level}`}
                    aria-label={`Rank saat ini: ${currentRank.name} Level ${currentRank.level}`}
                    className="w-7 h-7 rounded-full bg-warm-cream/70 border border-border-gray/80 flex items-center justify-center p-0.5 hover:border-primary-indigo/50 hover:scale-105 transition-all shrink-0"
                  >
                    <RankBadge rank={currentRank.id} size="xs" className="w-6 h-6" />
                  </Link>
                </div>

                {/* Simple Total EXP Progress Bar (receives flying EXP orbs when claiming Daily Quest) */}
                <div
                  ref={profileBarRef}
                  className={`w-full h-2 rounded-full bg-light-gray border border-border-gray/80 overflow-hidden transition-all duration-300 ${
                    barPulsing
                      ? "ring-2 ring-primary-indigo/40 scale-[1.03]"
                      : ""
                  }`}
                >
                  <div
                    className="h-full rounded-full bg-primary-indigo transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{ width: `${Math.max(xpBarPercent, displayedXp > 0 ? 5 : 0)}%` }}
                  />
                </div>
              </div>

              {!isAuthenticated && (
                <div className="flex flex-col gap-1.5">
                  <Link
                    href="/login"
                    className="w-full py-2 px-3 rounded-[12px] bg-primary-indigo text-pure-white hover:bg-primary-indigo-dark font-headline font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{t.nav.signIn}</span>
                  </Link>
                  <Link
                    href="/register"
                    className="w-full py-2 px-3 rounded-[12px] bg-primary-soft text-primary-indigo hover:bg-primary-indigo/15 font-headline font-bold text-xs flex items-center justify-center transition-colors"
                  >
                    <span>{t.nav.signUp}</span>
                  </Link>
                </div>
              )}
            </div>

            {menuOpen && !collapsed && (
              <div className="absolute left-0 mt-2 w-full rounded-[16px] border border-border-gray bg-pure-white shadow-soft p-1.5 z-30 flex flex-col gap-0.5">
                <Link
                  href="/profile"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-xs font-medium text-deep-charcoal hover:bg-light-gray transition-colors"
                >
                  <UserIcon className="w-3.5 h-3.5 text-muted-ink" />
                  <span>{t.nav.profile}</span>
                </Link>
                {showAdminDashboard && (
                  <Link
                    href="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-xs font-medium text-primary-indigo hover:bg-primary-soft transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{t.nav.adminDashboard}</span>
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
                    <span>{loggingOut ? t.nav.signingOut : t.nav.signOut}</span>
                  </button>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-xs font-medium text-deep-charcoal hover:bg-light-gray transition-colors"
                  >
                    <LogIn className="w-3.5 h-3.5 text-muted-ink" />
                    <span>{t.nav.signIn}</span>
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Navigation Links */}
          <nav
            data-tour="dashboard-nav"
            aria-label="Navigasi utama"
            className="flex flex-col gap-1"
          >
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
            title="Scrolio"
            aria-label="Scrolio Home"
            className="w-11 h-11 rounded-[14px] bg-pure-white border border-border-gray hover:border-primary-indigo/35 transition-colors flex items-center justify-center p-1.5 shadow-xs"
          >
            <ScrolioLogo variant="mini" className="w-full h-full" />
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
