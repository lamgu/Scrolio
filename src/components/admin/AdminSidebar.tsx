"use client";

import Link from "next/link";
import {
  Activity,
  Award,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Sliders,
  Trophy,
  Users,
  X,
  Zap,
} from "lucide-react";
import type { PublicUser } from "@/lib/types";

export type AdminSection =
  | "overview"
  | "contents"
  | "users"
  | "activities"
  | "evaluations"
  | "audit-logs";

export type AdminSystemAction = "scoring" | "daily-quests" | "energy";

interface AdminSidebarProps {
  admin: PublicUser;
  activeSection: AdminSection;
  onSelectSection: (section: AdminSection) => void;
  onOpenSystemModal: (action: AdminSystemAction) => void;
  onLogout: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AdminSidebar({
  admin,
  activeSection,
  onSelectSection,
  onOpenSystemModal,
  onLogout,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: AdminSidebarProps) {
  const groups = [
    {
      label: "Overview",
      items: [
        {
          id: "overview" as const,
          label: "Dashboard Overview",
          icon: LayoutDashboard,
        },
      ],
    },
    {
      label: "Management",
      items: [
        {
          id: "contents" as const,
          label: "Content Management",
          icon: FileText,
        },
        {
          id: "users" as const,
          label: "User Management",
          icon: Users,
        },
      ],
    },
    {
      label: "Monitoring",
      items: [
        {
          id: "activities" as const,
          label: "User Activity",
          icon: Activity,
        },
        {
          id: "evaluations" as const,
          label: "Evaluation Results",
          icon: Award,
        },
        {
          id: "audit-logs" as const,
          label: "Audit Log",
          icon: History,
        },
      ],
    },
  ];

  const systemItems: {
    id: AdminSystemAction;
    label: string;
    icon: typeof Sliders;
  }[] = [
    { id: "scoring", label: "Scoring Config", icon: Sliders },
    { id: "daily-quests", label: "Daily Quests", icon: Trophy },
    { id: "energy", label: "Energy Config", icon: Zap },
  ];

  function renderNavContent(isMobile: boolean) {
    const isCollapsed = !isMobile && collapsed;

    return (
      <div className="flex flex-col h-full justify-between">
        <div className="flex flex-col gap-4">
          {/* Brand Header */}
          <div className="flex items-center justify-between gap-2 px-2 pt-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-[12px] bg-pure-white border border-primary-indigo/25 flex items-center justify-center p-1 shrink-0 shadow-xs">
                <img
                  src="/images/Jupi.svg"
                  alt="Scrolio"
                  className="w-full h-full object-contain"
                />
              </div>
              {!isCollapsed && (
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-headline font-extrabold text-base text-deep-charcoal tracking-tight">
                      scrolio.
                    </span>
                    <span className="px-1.5 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-[10px] font-bold">
                      {admin.role === "super_admin" ? "Super" : "Admin"}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-ink truncate">
                    {admin.display_name}
                  </p>
                </div>
              )}
            </div>

            {isMobile ? (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Tutup menu"
                className="w-8 h-8 rounded-[10px] border border-border-gray flex items-center justify-center text-muted-ink hover:text-deep-charcoal"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
                title={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
                className="w-7 h-7 rounded-[8px] border border-border-gray bg-pure-white hover:bg-light-gray flex items-center justify-center text-muted-ink hover:text-deep-charcoal transition-colors shrink-0"
              >
                {collapsed ? (
                  <ChevronRight className="w-3.5 h-3.5" />
                ) : (
                  <ChevronLeft className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>

          {/* Grouped Navigation */}
          <nav aria-label="Menu Admin" className="flex flex-col gap-4">
            {groups.map((group) => (
              <div key={group.label} className="flex flex-col gap-1">
                {!isCollapsed && (
                  <span className="px-3 text-[10px] font-headline font-extrabold uppercase tracking-wider text-subtle-ink">
                    {group.label}
                  </span>
                )}
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={isCollapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      onClick={() => {
                        onSelectSection(item.id);
                        if (isMobile) onCloseMobile();
                      }}
                      className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-[12px] text-xs font-headline font-bold transition-colors ${
                        isCollapsed ? "justify-center" : ""
                      } ${
                        active
                          ? "bg-primary-soft text-primary-indigo"
                          : "text-muted-ink hover:bg-light-gray hover:text-deep-charcoal"
                      }`}
                    >
                      {active && (
                        <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-primary-indigo" />
                      )}
                      <Icon className="w-4 h-4 shrink-0" />
                      {!isCollapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            ))}

            {/* System */}
            <div className="flex flex-col gap-1">
              {!isCollapsed && (
                <span className="px-3 text-[10px] font-headline font-extrabold uppercase tracking-wider text-subtle-ink">
                  System
                </span>
              )}
              {systemItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={isCollapsed ? item.label : undefined}
                    onClick={() => {
                      onOpenSystemModal(item.id);
                      if (isMobile) onCloseMobile();
                    }}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-[12px] text-xs font-headline font-bold text-muted-ink hover:bg-light-gray hover:text-deep-charcoal transition-colors ${
                      isCollapsed ? "justify-center" : ""
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          </nav>
        </div>

        {/* Account */}
        <div className="flex flex-col gap-1 pt-4 border-t border-border-gray">
          {!isCollapsed && (
            <span className="px-3 text-[10px] font-headline font-extrabold uppercase tracking-wider text-subtle-ink mb-0.5">
              Account
            </span>
          )}
          <Link
            href="/"
            title={isCollapsed ? "Lihat Discover Feed" : undefined}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-[12px] text-xs font-headline font-bold text-muted-ink hover:bg-warm-cream hover:text-deep-charcoal transition-colors ${
              isCollapsed ? "justify-center" : ""
            }`}
          >
            <Compass className="w-4 h-4 shrink-0 text-primary-indigo" />
            {!isCollapsed && <span className="truncate">Discover Feed</span>}
          </Link>

          <button
            type="button"
            onClick={onLogout}
            title={isCollapsed ? "Keluar" : undefined}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-[12px] text-xs font-headline font-bold text-secondary-coral-dark hover:bg-secondary-soft transition-colors ${
              isCollapsed ? "justify-center" : ""
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!isCollapsed && <span className="truncate">Keluar</span>}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <aside
        aria-label="Sidebar Admin"
        className={`hidden lg:flex flex-col shrink-0 border-r border-border-gray bg-pure-white p-3.5 sticky top-0 h-screen overflow-y-auto no-scrollbar transition-[width] duration-300 ease-in-out ${
          collapsed ? "w-[76px]" : "w-[256px]"
        }`}
      >
        {renderNavContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex bg-deep-charcoal/45"
          onClick={onCloseMobile}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-[272px] max-w-[85vw] h-full bg-pure-white border-r border-border-gray p-4 overflow-y-auto"
          >
            {renderNavContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
