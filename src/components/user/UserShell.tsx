"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  BookOpen,
  Clock,
  Compass,
  Flame,
  Map,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import type { PublicUser } from "@/lib/types";
import type { DailyQuestPeriodPayload } from "@/lib/daily-quests";
import type { UserEnergyState } from "@/lib/energy";
import type { UserStreakState } from "@/lib/streak";
import { canAccessAdmin } from "@/lib/rbac";
import { LeftSidebar } from "./LeftSidebar";
import { RightSidebar } from "./RightSidebar";
import { EnergyIndicator } from "@/components/shared/EnergyIndicator";
import { DailyQuestPanel } from "@/components/quests/DailyQuestPanel";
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
  { href: "/level", label: "Level", icon: Award },
  { href: "/activity", label: "Activity", icon: Clock },
  { href: "/settings", label: "Profil", icon: Settings },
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

  const lastScrollYRef = useRef(0);
  const downwardAccumRef = useRef(0);
  const upwardAccumRef = useRef(0);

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
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 border-b border-border-gray bg-pure-white/95 backdrop-blur-sm">
        <Link href="/" className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
          <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-border-gray bg-pure-white p-1 flex items-center justify-center shrink-0">
            <img
              src="/images/Jupi.svg"
              alt="Jupi — Scrolio"
              width={22}
              height={26}
              className="w-full h-full object-contain"
            />
          </span>
          <span className="font-headline font-extrabold text-lg sm:text-xl text-primary-indigo tracking-tight">
            scrolio.
          </span>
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
              <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-soft-yellow text-deep-charcoal" />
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
              <Flame
                className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${
                  streak.activeToday
                    ? "text-secondary-coral fill-secondary-coral/40"
                    : "text-subtle-ink"
                }`}
              />
              {streak.currentStreak}d
            </span>
            {dailyQuests.quests.length > 0 && (
              <>
                <span className="text-border-gray">|</span>
                <span className="relative inline-flex items-center gap-1 text-primary-indigo">
                  <span className="relative inline-flex">
                    <Trophy className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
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
                <Flame
                  className={`w-4 h-4 ${
                    streak.activeToday
                      ? "text-secondary-coral fill-secondary-coral/40"
                      : "text-subtle-ink"
                  }`}
                />
                <span>Daily Streak</span>
              </div>
              <p className="font-mono font-semibold text-base text-deep-charcoal mt-1 tabular-nums">
                {streak.currentStreak} Hari
              </p>
            </div>

            <div className="rounded-[14px] bg-primary-soft border border-primary-indigo/20 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-primary-indigo">
                <Sparkles className="w-4 h-4" />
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

      {/* Desktop Left Sidebar — Profile & Navigation (auto-collapses smoothly on scroll) */}
      <LeftSidebar
        user={user}
        isAuthenticated={isAuthenticated}
        collapsed={scrollCollapsed}
        onRequestExpand={() => setScrollCollapsed(false)}
      />

      {/* Center Main Feed — Pure White */}
      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 lg:py-6 bg-pure-white">
        {children}
      </main>

      {/* Desktop Right Sidebar — Energy, Daily Streak & Daily Quest (hidden on Rank page so Leaderboard occupies the right side) */}
      {!isRankPage && (
        <RightSidebar
          user={user}
          dailyQuests={dailyQuests}
          energy={energy}
          streak={streak}
          collapsed={scrollCollapsed}
          onRequestExpand={() => setScrollCollapsed(false)}
        />
      )}

      {/* Mobile Bottom Navigation */}
      <nav
        data-tour="mobile-nav"
        aria-label="Navigasi bawah mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border-gray bg-pure-white/95 backdrop-blur-sm px-1.5 sm:px-2 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-around gap-0.5"
      >
        {MOBILE_NAV.map((item) => {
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
              className={`flex-1 max-w-[76px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1.5 py-1 rounded-[12px] text-[10px] sm:text-[11px] font-headline font-bold transition-colors ${
                isActive ? "text-primary-indigo bg-primary-soft/70" : "text-muted-ink"
              }`}
            >
              <Icon className="w-[19px] h-[19px] sm:w-5 sm:h-5" strokeWidth={isActive ? 2.4 : 2} />
              <span className="truncate max-w-full">
                {item.href === "/settings" ? t.nav.profileShort : item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
