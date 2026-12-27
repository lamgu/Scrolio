"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { logoutSession } from "@/lib/auth-client";
import { useLanguage } from "@/components/shared/LanguageProvider";

interface LogoutButtonProps {
  redirectTo?: string;
  className?: string;
  label?: string;
}

export function LogoutButton({
  redirectTo = "/login",
  className,
  label,
}: LogoutButtonProps) {
  const router = useRouter();
  const { t } = useLanguage();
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
      <span>{loading ? t.nav.signingOut : label || t.nav.signOut}</span>
    </button>
  );
}
