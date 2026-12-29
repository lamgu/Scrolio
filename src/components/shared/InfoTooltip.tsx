"use client";

import { useEffect, useRef, useState } from "react";
import { Info } from "lucide-react";

interface InfoTooltipProps {
  text: string;
  label?: string;
}

/**
 * Compact circular "i" icon that reveals an explanation popover on hover or click,
 * keeping card headers ultra-clean with title-only typography.
 */
export function InfoTooltip({ text, label = "Informasi" }: InfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  return (
    <div
      ref={wrapperRef}
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={label}
        aria-expanded={open}
        className="w-6 h-6 rounded-full border border-border-gray bg-pure-white hover:bg-primary-soft hover:border-primary-indigo/35 text-muted-ink hover:text-primary-indigo inline-flex items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/35"
      >
        <Info className="w-3.5 h-3.5" />
      </button>

      {open && (
        <div
          role="tooltip"
          className="absolute left-1/2 -translate-x-1/2 sm:left-0 sm:translate-x-0 top-8 z-40 w-60 sm:w-64 rounded-[14px] bg-deep-charcoal text-pure-white px-3.5 py-2.5 text-xs leading-relaxed shadow-lg pointer-events-none"
        >
          {text}
        </div>
      )}
    </div>
  );
}
