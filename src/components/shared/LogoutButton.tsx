"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { logoutSession } from "@/lib/auth-client";

interface LogoutButtonProps {
  redirectTo?: string;
  className?: string;
  label?: string;
}

export function LogoutButton({
  redirectTo = "/login",
  className,
  label = "Keluar",
}: LogoutButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    if (loading) return;
    setLoading(true);
    try {
      await logoutSession();
      router.push(redirectTo);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      className={
        className ||
        "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[14px] border border-secondary-coral/40 bg-secondary-soft hover:bg-secondary-coral/20 font-headline font-bold text-xs text-secondary-coral-dark transition-colors disabled:opacity-60"
      }
    >
      <LogOut className="w-4 h-4" />
      <span>{loading ? "Keluar..." : label}</span>
    </button>
  );
}
