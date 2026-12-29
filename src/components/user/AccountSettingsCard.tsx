"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronUp,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
  ShieldCheck,
  UserCog,
} from "lucide-react";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { LogoutButton } from "@/components/shared/LogoutButton";
import { AuthAlert } from "@/components/shared/auth/AuthAlert";
import { AuthPasswordField } from "@/components/shared/auth/AuthPasswordField";
import { useLanguage } from "@/components/shared/LanguageProvider";

interface AccountSettingsCardProps {
  email: string;
  isAdmin: boolean;
  accountInfoText: string;
}

export function AccountSettingsCard({
  email,
  isAdmin,
  accountInfoText,
}: AccountSettingsCardProps) {
  const { t, tr } = useLanguage();
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    variant: "success" | "error";
    text: string;
  } | null>(null);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setFeedback(null);

    if (!currentPassword) {
      setFeedback({
        variant: "error",
        text: tr("Masukkan password saat ini.", "Enter your current password."),
      });
      return;
    }

    if (newPassword.length < 6) {
      setFeedback({
        variant: "error",
        text: tr(
          "Password baru minimal 6 karakter.",
          "New password must be at least 6 characters."
        ),
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setFeedback({
        variant: "error",
        text: tr(
          "Konfirmasi password tidak cocok.",
          "Password confirmation does not match."
        ),
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          variant: "error",
          text:
            data.error ||
            tr("Gagal mengubah password.", "Failed to update password."),
        });
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setFeedback({
        variant: "success",
        text:
          data.message ||
          tr("Password berhasil diperbarui.", "Password updated successfully."),
      });
    } catch {
      setFeedback({
        variant: "error",
        text: tr(
          "Tidak dapat terhubung ke server.",
          "Could not connect to the server."
        ),
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      data-tour="settings-preferences"
      aria-label={tr("Pengaturan Akun", "Account Settings")}
      className="rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col gap-4"
    >
      {/* Header: Title + Info Icon only */}
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 rounded-[12px] border border-primary-indigo/20 bg-primary-soft text-primary-indigo flex items-center justify-center shrink-0">
          <UserCog className="w-5 h-5" />
        </span>
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-headline font-extrabold text-base text-deep-charcoal">
            {tr("Akun", "Account")}
          </h2>
          <InfoTooltip
            label={tr("Informasi akun", "Account info")}
            text={accountInfoText}
          />
        </div>
      </div>

      {/* Active Email Row */}
      <div className="rounded-[14px] bg-light-gray/65 px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Mail className="w-4 h-4 text-primary-indigo shrink-0" />
          <span className="text-xs sm:text-sm font-semibold text-deep-charcoal truncate">
            {email}
          </span>
        </div>
      </div>

      {/* Change Password Collapsible Row */}
      <div className="rounded-[14px] border border-border-gray/80 bg-pure-white overflow-hidden">
        <button
          type="button"
          onClick={() => {
            setPasswordOpen((v) => !v);
            setFeedback(null);
          }}
          aria-expanded={passwordOpen}
          className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-light-gray/45 transition-colors text-left"
        >
          <span className="inline-flex items-center gap-2.5 font-headline font-bold text-xs sm:text-sm text-deep-charcoal">
            <KeyRound className="w-4 h-4 text-primary-indigo shrink-0" />
            <span>{tr("Ganti Password", "Change Password")}</span>
          </span>
          {passwordOpen ? (
            <ChevronUp className="w-4 h-4 text-muted-ink shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-muted-ink shrink-0" />
          )}
        </button>

        {passwordOpen && (
          <form
            onSubmit={handleChangePassword}
            noValidate
            className="px-4 pb-4 pt-3 border-t border-border-gray/80 flex flex-col gap-3.5"
          >
            {feedback && (
              <AuthAlert variant={feedback.variant} message={feedback.text} />
            )}

            <AuthPasswordField
              id="settings-current-password"
              name="currentPassword"
              label={tr("Password Saat Ini", "Current Password")}
              autoComplete="current-password"
              placeholder="••••••••"
              value={currentPassword}
              onChange={setCurrentPassword}
              disabled={submitting}
            />

            <AuthPasswordField
              id="settings-new-password"
              name="newPassword"
              label={tr("Password Baru", "New Password")}
              autoComplete="new-password"
              placeholder="••••••••"
              value={newPassword}
              onChange={setNewPassword}
              disabled={submitting}
            />

            <AuthPasswordField
              id="settings-confirm-password"
              name="confirmPassword"
              label={tr("Konfirmasi Password", "Confirm Password")}
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={setConfirmPassword}
              disabled={submitting}
            />

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setPasswordOpen(false);
                  setFeedback(null);
                  setCurrentPassword("");
                  setNewPassword("");
                  setConfirmPassword("");
                }}
                className="px-3.5 py-2 rounded-[12px] border border-border-gray bg-pure-white hover:bg-light-gray font-headline font-bold text-xs text-muted-ink transition-colors"
              >
                {tr("Batal", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-[12px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs border-b-2 border-primary-indigo-dark inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{tr("Simpan Password", "Save Password")}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Account Actions */}
      <div
        className={`grid gap-3 pt-1 ${
          isAdmin ? "sm:grid-cols-3" : "sm:grid-cols-2"
        }`}
      >
        <Link
          href="/login"
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-[14px] border border-border-gray bg-light-gray/60 hover:bg-warm-cream font-headline font-bold text-xs text-deep-charcoal transition-colors min-h-[42px]"
        >
          <LogIn className="w-4 h-4 text-primary-indigo" />
          <span>{t.settings.switchAccount}</span>
        </Link>

        {isAdmin && (
          <Link
            href="/admin"
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-[14px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs transition-colors min-h-[42px]"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{t.settings.adminPanel}</span>
          </Link>
        )}

        <LogoutButton redirectTo="/login" />
      </div>
    </section>
  );
}
