"use client";

import { useState } from "react";
import { Wand2 } from "lucide-react";
import { AdminAnimationLabModal } from "./AdminAnimationLabModal";

/**
 * Floating Admin-only quick button to open the Scrolio Animation Testing Lab.
 * Mounted ONLY when the authenticated user has an admin or super_admin role.
 */
export function AdminAnimationTrigger() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Buka Admin Animation Test Lab"
        title="Admin Only: Test Animasi"
        className="fixed bottom-24 lg:bottom-5 right-3.5 lg:right-5 z-40 inline-flex items-center gap-1.5 lg:gap-2 px-3 py-2 lg:px-3.5 lg:py-2.5 rounded-full bg-deep-charcoal hover:bg-primary-indigo text-pure-white border border-pure-white/15 shadow-lg hover:shadow-xl transition-all active:scale-95 group"
      >
        <Wand2 className="w-4 h-4 text-soft-yellow group-hover:rotate-12 transition-transform" />
        <span className="font-headline font-extrabold text-xs tracking-tight">
          Test Animasi
        </span>
        <span className="px-1.5 py-0.5 rounded-full bg-soft-yellow/20 text-soft-yellow font-mono text-[9px] font-extrabold uppercase tracking-wider">
          Admin
        </span>
      </button>

      <AdminAnimationLabModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
