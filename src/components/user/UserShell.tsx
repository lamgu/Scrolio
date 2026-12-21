"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Compass,
  Flame,
  Map,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import type { DailyQuestItem, PublicUser } from "@/lib/types";
import { LeftSidebar } from "./LeftSidebar";
import { RightSidebar } from "./RightSidebar";

interface UserShellProps {
  user: PublicUser;
  isAuthenticated: boolean;
  quests: DailyQuestItem[];
  children: React.ReactNode;
}

const MOBILE_NAV = [
  { href: "/", label: "Discover", icon: Compass },
  { href: "/learning-maps", label: "Maps", icon: Map },
  { href: "/quests", label: "Quests", icon: Trophy },
  { href: "/activity", label: "Activity", icon: Clock },
  { href: "/settings", label: "Profil", icon: Settings },
];

export function UserShell({
  user,
  isAuthenticated,
  quests,
  children,
}: UserShellProps) {
  const pathname = usePathname();
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);

  const completedQuests = quests.filter((q) => q.completed).length;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-pure-white">
      {/* Mobile & Tablet Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-2.5 border-b border-border-gray bg-pure-white/95 backdrop-blur-sm">
        <Link href="/" className="flex items-center gap-2">
          <img
            src="/images/scrolio-mascot.png"
            alt="Scrolio"
            className="w-8 h-8 rounded-full object-cover border border-border-gray bg-warm-cream"
          />
          <span className="font-headline font-extrabold text-xl text-primary-indigo tracking-tight">
            scrolio.
          </span>
        </Link>

        <div className="flex items-center gap-2">
          {/* Compact Daily Progress Trigger */}
          <button
            type="button"
            onClick={() => setMobilePanelOpen((o) => !o)}
            aria-expanded={mobilePanelOpen}
            aria-label="Buka panel Daily Streak dan Quests"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-warm-cream border border-border-gray text-xs font-mono font-semibold text-deep-charcoal"
          >
            <span className="inline-flex items-center gap-1 text-secondary-coral-dark">
              <Flame className="w-3.5 h-3.5 text-secondary-coral fill-secondary-coral/30" />
              {user.current_streak}d
            </span>
            <span className="text-border-gray">|</span>
            <span className="inline-flex items-center gap-1 text-primary-indigo">
              <Trophy className="w-3.5 h-3.5" />
              {completedQuests}/{quests.length}
            </span>
          </button>

          <Link
            href={user.role === "admin" ? "/admin" : "/admin/login"}
            aria-label="Portal Admin"
            className="w-8 h-8 rounded-full border border-border-gray bg-light-gray flex items-center justify-center text-muted-ink hover:text-primary-indigo"
          >
            <ShieldCheck className="w-4 h-4" />
          </Link>
        </div>
      </header>

      {/* Mobile Compact Daily Progress Panel */}
      {mobilePanelOpen && (
        <div className="lg:hidden fixed inset-x-0 top-[53px] z-30 border-b border-border-gray bg-pure-white shadow-soft p-4 flex flex-col gap-3">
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

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-[14px] bg-warm-cream border border-border-gray p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-secondary-coral-dark">
                <Flame className="w-4 h-4 text-secondary-coral" />
                <span>Daily Streak</span>
              </div>
              <p className="font-mono font-semibold text-base text-deep-charcoal mt-1 tabular-nums">
                {user.current_streak} Hari
              </p>
              <p className="text-[11px] text-muted-ink">5/7 hari minggu ini</p>
            </div>

            <div className="rounded-[14px] bg-primary-soft border border-primary-indigo/20 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-primary-indigo">
                <Sparkles className="w-4 h-4" />
                <span>Total XP</span>
              </div>
              <p className="font-mono font-semibold text-base text-deep-charcoal mt-1 tabular-nums">
                {user.total_xp.toLocaleString("id-ID")} XP
              </p>
              <p className="text-[11px] text-muted-ink">{user.skill_level}</p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-headline font-bold text-xs text-muted-ink">
              Daily Quests ({completedQuests}/{quests.length})
            </span>
            {quests.map((q) => {
              const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
              return (
                <div
                  key={q.id}
                  className="rounded-[12px] border border-border-gray px-3 py-2 flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-deep-charcoal">{q.title}</span>
                    {q.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-mint-dark shrink-0" />
                    ) : (
                      <span className="font-mono text-primary-indigo font-semibold">
                        {q.progress}/{q.target}
                      </span>
                    )}
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-light-gray overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        q.completed ? "bg-mint-accent" : "bg-primary-indigo"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Desktop Left Sidebar — Profile & Navigation */}
      <LeftSidebar user={user} isAuthenticated={isAuthenticated} />

      {/* Center Main Feed — Pure White */}
      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 lg:py-6 bg-pure-white">
        {children}
      </main>

      {/* Desktop Right Sidebar — Daily Streak & Quests */}
      <RightSidebar user={user} quests={quests} />

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border-gray bg-pure-white/95 backdrop-blur-sm px-2 py-1.5 flex items-center justify-around"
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
              className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-[12px] text-[11px] font-headline font-bold transition-colors ${
                isActive ? "text-primary-indigo bg-primary-soft/70" : "text-muted-ink"
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 2} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
