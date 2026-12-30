"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  BookOpen,
  Compass,
  Map,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import type { PublicUser } from "@/lib/types";
import type { DailyQuestPeriodPayload } from "@/lib/daily-quests";
import type { UserEnergyState } from "@/lib/energy";
import type { UserStreakState } from "@/lib/streak";
import { canAccessAdmin } from "@/lib/rbac";
import { ScrolioLogo } from "@/components/shared/ScrolioLogo";
import { XpIcon } from "@/components/shared/XpIcon";
import { EnergyIcon } from "@/components/shared/EnergyIcon";
import { StreakIcon } from "@/components/shared/StreakIcon";
import { QuestIcon } from "@/components/shared/QuestIcon";
import { LeftSidebar } from "./LeftSidebar";
import { RightSidebar } from "./RightSidebar";
import { EnergyIndicator } from "@/components/shared/EnergyIndicator";
import { DailyQuestPanel } from "@/components/quests/DailyQuestPanel";
import { AdminAnimationTrigger } from "@/components/admin/AdminAnimationTrigger";
import { useLanguage } from "@/components/shared/LanguageProvider";

interface UserShellProps {
  user: PublicUser;
  isAuthenticated: boolean;
  dailyQuests: DailyQuestPeriodPayload;
  energy: UserEnergyState;
  streak: UserStreakState;
  children: React.ReactNode;
}

const MOBILE_NAV = [
  { href: "/", label: "Discover", icon: Compass },
  { href: "/learning-maps", label: "Maps", icon: Map },
  { href: "/level", label: "Rank", icon: Award },
  { href: "/profile", label: "Profil", icon: User },
];

const SCROLL_MIN_DEPTH_TO_COLLAPSE = 520;
const SCROLL_DOWN_COLLAPSE_DISTANCE = 260;
const SCROLL_UP_EXPAND_DISTANCE = 320;

export function UserShell({
  user,
  isAuthenticated,
  dailyQuests,
  energy,
  streak,
  children,
}: UserShellProps) {
  const pathname = usePathname();
  const { t } = useLanguage();
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [scrollCollapsed, setScrollCollapsed] = useState(false);
  const [manualCollapsed, setManualCollapsed] = useState(false);
  const [mobileNavHidden, setMobileNavHidden] = useState(false);

  const sidebarsCollapsed = scrollCollapsed || manualCollapsed;

  function handleExpandSidebars() {
    setManualCollapsed(false);
    setScrollCollapsed(false);
  }

  function handleCollapseSidebars() {
    setManualCollapsed(true);
  }

  const lastScrollYRef = useRef(0);
  const downwardAccumRef = useRef(0);
  const upwardAccumRef = useRef(0);
  const mobileDownAccumRef = useRef(0);
  const mobileUpAccumRef = useRef(0);
  const mobileNavCooldownRef = useRef(0);

  // Reveal floating mobile navbar whenever user navigates to a new route
  useEffect(() => {
    setMobileNavHidden(false);
    setMobilePanelOpen(false);
    mobileDownAccumRef.current = 0;
    mobileUpAccumRef.current = 0;
    mobileNavCooldownRef.current = 0;
  }, [pathname]);

  useEffect(() => {
    lastScrollYRef.current = window.scrollY;

    let rafId: number | null = null;

    function handleScroll() {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const currentY = Math.max(0, window.scrollY);
        const delta = currentY - lastScrollYRef.current;
        lastScrollYRef.current = currentY;
        const now = performance.now();

        // Mobile floating navbar auto-hide / auto-show (independent of desktop sidebar, with cooldown to prevent jitter)
        if (currentY <= 56) {
          mobileDownAccumRef.current = 0;
          mobileUpAccumRef.current = 0;
          setMobileNavHidden(false);
        } else if (now >= mobileNavCooldownRef.current) {
          if (delta > 1) {
            mobileUpAccumRef.current = 0;
            mobileDownAccumRef.current += delta;
            if (currentY > 88 && mobileDownAccumRef.current >= 56) {
              mobileDownAccumRef.current = 0;
              mobileNavCooldownRef.current = now + 200;
              setMobileNavHidden(true);
            }
          } else if (delta < -1) {
            mobileDownAccumRef.current = 0;
            mobileUpAccumRef.current += Math.abs(delta);
            if (mobileUpAccumRef.current >= 44) {
              mobileUpAccumRef.current = 0;
              mobileNavCooldownRef.current = now + 200;
              setMobileNavHidden(false);
            }
          }
        }

        // Always expand smoothly when near the top of the page
        if (currentY <= 80) {
          downwardAccumRef.current = 0;
          upwardAccumRef.current = 0;
          setScrollCollapsed(false);
          return;
        }

        if (delta > 1) {
          // Scrolling down: require deliberate downward travel past the first post
          upwardAccumRef.current = 0;
          downwardAccumRef.current += delta;
          if (
            currentY > SCROLL_MIN_DEPTH_TO_COLLAPSE &&
            downwardAccumRef.current >= SCROLL_DOWN_COLLAPSE_DISTANCE
          ) {
            downwardAccumRef.current = 0;
            setScrollCollapsed(true);
          }
        } else if (delta < -1) {
          // Scrolling up: require deliberate upward scroll before expanding
          downwardAccumRef.current = 0;
          upwardAccumRef.current += Math.abs(delta);
          if (upwardAccumRef.current >= SCROLL_UP_EXPAND_DISTANCE) {
            upwardAccumRef.current = 0;
            setScrollCollapsed(false);
          }
        }
      });
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const isRankPage = pathname === "/level" || pathname.startsWith("/level/");
  const claimedDailyQuests = dailyQuests.quests.filter(
    (q) => q.rewardGranted
  ).length;
  const hasClaimableDailyQuest = dailyQuests.quests.some(
    (q) => q.status === "completed" && !q.rewardGranted
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-pure-white">
      {/* Mobile & Tablet Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 border-b border-border-gray bg-pure-white">
        <Link href="/" aria-label="Scrolio Home" className="flex items-center min-w-0 shrink-0">
          <ScrolioLogo variant="mini" className="h-8 w-8 min-[420px]:hidden" />
          <ScrolioLogo className="hidden min-[420px]:block h-7 sm:h-8 w-auto" />
        </Link>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobilePanelOpen((o) => !o)}
            aria-expanded={mobilePanelOpen}
            aria-label="Buka panel Energi dan Daily Streak"
            className="inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 rounded-full bg-warm-cream border border-border-gray text-[11px] sm:text-xs font-mono font-semibold text-deep-charcoal min-h-[34px]"
          >
            <span className="inline-flex items-center gap-1 text-deep-charcoal">
              <EnergyIcon
                className="w-3.5 h-3.5 sm:w-4 sm:h-4"
                inactive={energy.currentEnergy <= 0}
              />
              {energy.currentEnergy}/{energy.maxEnergy}
            </span>
            <span className="text-border-gray">|</span>
            <span
              className={`inline-flex items-center gap-1 ${
                streak.activeToday
                  ? "text-secondary-coral-dark"
                  : "text-muted-ink"
              }`}
            >
              <StreakIcon
                className="w-3.5 h-3.5 sm:w-4 sm:h-4"
                inactive={!streak.activeToday}
              />
              {streak.currentStreak}d
            </span>
            {dailyQuests.quests.length > 0 && (
              <>
                <span className="text-border-gray">|</span>
                <span className="relative inline-flex items-center gap-1 text-primary-indigo">
                  <span className="relative inline-flex">
                    <QuestIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    {hasClaimableDailyQuest && !mobilePanelOpen && (
                      <span
                        aria-label="Ada reward Daily Quest siap diklaim"
                        className="absolute -top-1 -left-1 w-2 h-2 rounded-full bg-red-500 ring-2 ring-warm-cream"
                      />
                    )}
                  </span>
                  {claimedDailyQuests}/{dailyQuests.quests.length}
                </span>
              </>
            )}
          </button>

          <Link
            href="/how-to-play"
            aria-label="How to Play"
            className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors shrink-0 ${
              pathname === "/how-to-play"
                ? "border-primary-indigo bg-primary-soft text-primary-indigo"
                : "border-border-gray bg-pure-white text-muted-ink hover:text-primary-indigo"
            }`}
          >
            <BookOpen className="w-4 h-4" />
          </Link>

          {isAuthenticated && canAccessAdmin(user.role) && (
            <Link
              href="/admin"
              aria-label="Portal Admin"
              className="w-8 h-8 rounded-full border border-border-gray bg-light-gray flex items-center justify-center text-muted-ink hover:text-primary-indigo shrink-0"
            >
              <ShieldCheck className="w-4 h-4" />
            </Link>
          )}
        </div>
      </header>

      {/* Mobile Compact Daily Progress Panel */}
      {mobilePanelOpen && (
        <div className="lg:hidden fixed inset-x-0 top-[53px] z-30 max-h-[calc(100dvh-53px)] overflow-y-auto border-b border-border-gray bg-pure-white shadow-soft p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="font-headline font-bold text-sm text-deep-charcoal">
              Daily Progress — {user.display_name}
            </span>
            <button
              type="button"
              onClick={() => setMobilePanelOpen(false)}
              aria-label="Tutup panel"
              className="w-7 h-7 rounded-full bg-light-gray flex items-center justify-center text-muted-ink"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <EnergyIndicator initialEnergy={energy} variant="card" />

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-[14px] bg-warm-cream border border-border-gray p-3">
              <div
                className={`flex items-center gap-1.5 text-xs font-bold ${
                  streak.activeToday
                    ? "text-secondary-coral-dark"
                    : "text-muted-ink"
                }`}
              >
                <StreakIcon
                  className="w-4 h-4"
                  inactive={!streak.activeToday}
                />
                <span>Daily Streak</span>
              </div>
              <p className="font-mono font-semibold text-base text-deep-charcoal mt-1 tabular-nums">
                {streak.currentStreak} Hari
              </p>
            </div>

            <div className="rounded-[14px] bg-primary-soft border border-primary-indigo/20 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-primary-indigo">
                <XpIcon className="w-4 h-4" />
                <span>Total XP</span>
              </div>
              <p className="font-mono font-semibold text-base text-deep-charcoal mt-1 tabular-nums">
                {user.total_xp.toLocaleString("id-ID")} XP
              </p>
            </div>
          </div>

          <DailyQuestPanel initialData={dailyQuests} variant="mobile" />
        </div>
      )}

      {/* Desktop Left Sidebar — Profile & Navigation (synced collapse/expand with RightSidebar) */}
      <LeftSidebar
        user={user}
        isAuthenticated={isAuthenticated}
        collapsed={sidebarsCollapsed}
        onRequestExpand={handleExpandSidebars}
      />

      {/* Center Main Feed — Pure White */}
      <main className="flex-1 min-w-0 overflow-x-clip lg:overflow-x-visible px-3.5 sm:px-6 lg:px-8 py-4 sm:py-5 lg:py-6 bg-pure-white">
        {children}
      </main>

      {/* Desktop Right Sidebar — Energy, Daily Streak & Daily Quest (hidden on Rank page so Leaderboard occupies the right side) */}
      {!isRankPage && (
        <RightSidebar
          user={user}
          dailyQuests={dailyQuests}
          energy={energy}
          streak={streak}
          collapsed={sidebarsCollapsed}
          onRequestCollapse={handleCollapseSidebars}
          onRequestExpand={handleExpandSidebars}
        />
      )}

      {/* Mobile Floating Pill Bottom Navigation (auto-hides smoothly on scroll down) */}
      <nav
        data-tour="mobile-nav"
        aria-label="Navigasi bawah mobile"
        className={`lg:hidden fixed left-1/2 -translate-x-1/2 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 w-[calc(100%-2rem)] max-w-[296px] rounded-[26px] border border-border-gray/85 bg-pure-white shadow-[0_12px_32px_rgba(41,40,61,0.14)] p-1.5 flex items-center justify-between gap-1.5 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          mobileNavHidden || mobilePanelOpen
            ? "translate-y-[150%] opacity-0 pointer-events-none"
            : "translate-y-0 opacity-100"
        }`}
      >
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const label =
            item.href === "/profile" ? t.nav.profileShort : item.label;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={label}
              title={label}
              aria-current={isActive ? "page" : undefined}
              className={`flex-1 h-[48px] rounded-[20px] flex items-center justify-center transition-all duration-200 active:scale-95 ${
                isActive
                  ? "bg-primary-indigo/20 text-deep-charcoal shadow-2xs"
                  : "bg-[#F7F7FA]/85 text-deep-charcoal/75 hover:bg-light-gray hover:text-deep-charcoal"
              }`}
            >
              <Icon
                className="w-[21px] h-[21px]"
                strokeWidth={isActive ? 2.4 : 2}
              />
            </Link>
          );
        })}
      </nav>

      {/* Admin-only Floating Animation Test Lab Trigger */}
      {isAuthenticated && canAccessAdmin(user.role) && <AdminAnimationTrigger />}
    </div>
  );
}
