"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AtSign, Check, Loader2, Save, User as UserIcon } from "lucide-react";
import { AuthAlert } from "@/components/shared/auth/AuthAlert";
import { AuthField } from "@/components/shared/auth/AuthField";
import { SkillLevelSelector } from "@/components/shared/SkillLevelSelector";
import {
  OFFICIAL_MASCOTS,
  isOfficialMascotSvg,
  resolveMascotAvatar,
} from "@/components/shared/ScrolioMascot";
import { useLanguage } from "@/components/shared/LanguageProvider";
import type { MainUserLevel, PublicUser } from "@/lib/types";

interface ProfileSettingsFormProps {
  initialUser: PublicUser;
}

interface FieldErrors {
  display_name?: string;
  username?: string;
}

const USERNAME_PATTERN = /^[a-z0-9._-]+$/;

export function ProfileSettingsForm({ initialUser }: ProfileSettingsFormProps) {
  const router = useRouter();
  const { t, tr } = useLanguage();

  const [displayName, setDisplayName] = useState(initialUser.display_name);
  const [username, setUsername] = useState(initialUser.username);
  const [avatarUrl, setAvatarUrl] = useState(
    resolveMascotAvatar(initialUser.avatar_url)
  );
  const [skillLevel, setSkillLevel] = useState<MainUserLevel>(
    initialUser.skill_level
  );

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [statusMessage, setStatusMessage] = useState<{
    variant: "success" | "error";
    text: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const hasChanges =
    displayName.trim() !== initialUser.display_name ||
    username.trim().toLowerCase() !== initialUser.username ||
    avatarUrl !== resolveMascotAvatar(initialUser.avatar_url) ||
    skillLevel !== initialUser.skill_level;

  function validate(): FieldErrors {
    const errors: FieldErrors = {};
    const trimmedName = displayName.trim();
    const trimmedUsername = username.trim().toLowerCase();

    if (trimmedName.length < 2) {
      errors.display_name = tr(
        "Nama tampilan minimal 2 karakter.",
        "Display name must be at least 2 characters."
      );
    } else if (trimmedName.length > 60) {
      errors.display_name = tr(
        "Nama tampilan maksimal 60 karakter.",
        "Display name can be at most 60 characters."
      );
    }

    if (trimmedUsername.length < 3) {
      errors.username = tr(
        "Username minimal 3 karakter.",
        "Username must be at least 3 characters."
      );
    } else if (trimmedUsername.length > 24) {
      errors.username = tr(
        "Username maksimal 24 karakter.",
        "Username can be at most 24 characters."
      );
    } else if (!USERNAME_PATTERN.test(trimmedUsername)) {
      errors.username = tr(
        "Username hanya boleh berisi huruf kecil, angka, titik, garis bawah, atau tanda hubung.",
        "Username can only contain lowercase letters, numbers, dots, underscores, or hyphens."
      );
    }

    return errors;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving || !hasChanges) return;

    setStatusMessage(null);
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName.trim(),
          username: username.trim().toLowerCase(),
          avatar_url: avatarUrl,
          skill_level: skillLevel,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setStatusMessage({
          variant: "error",
          text: data.error || "Gagal menyimpan perubahan profil.",
        });
        return;
      }

      if (data.user) {
        setDisplayName(data.user.display_name);
        setUsername(data.user.username);
        setAvatarUrl(resolveMascotAvatar(data.user.avatar_url));
        setSkillLevel(data.user.skill_level);
      }

      setStatusMessage({
        variant: "success",
        text: data.message || "Perubahan profil berhasil disimpan.",
      });
      router.refresh();
    } catch {
      setStatusMessage({
        variant: "error",
        text: "Tidak dapat terhubung ke server. Silakan coba lagi.",
      });
    } finally {
      setSaving(false);
    }
  }

  const mascotChoices = Object.values(OFFICIAL_MASCOTS);
  const currentIsMascot = isOfficialMascotSvg(avatarUrl);

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      {statusMessage && (
        <AuthAlert variant={statusMessage.variant} message={statusMessage.text} />
      )}

      {/* Avatar Picker */}
      <div className="flex flex-col gap-2">
        <span className="font-headline font-bold text-xs text-deep-charcoal">
          {t.settings.avatarLabel}
        </span>
        <div className="flex items-center gap-2.5 flex-wrap">
          {mascotChoices.map((mascot) => {
            const selected = avatarUrl === mascot.src;
            return (
              <button
                key={mascot.key}
                type="button"
                disabled={saving}
                onClick={() => setAvatarUrl(mascot.src)}
                aria-label={`Pilih avatar ${mascot.name}`}
                aria-pressed={selected}
                className={`relative w-12 h-12 rounded-full border-2 p-1.5 flex items-center justify-center transition-all ${
                  selected
                    ? "border-primary-indigo bg-primary-soft scale-105"
                    : "border-border-gray bg-pure-white hover:border-primary-indigo/40"
                }`}
              >
                <img
                  src={mascot.src}
                  alt={mascot.name}
                  className="w-full h-full object-contain"
                />
                {selected && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-primary-indigo text-pure-white flex items-center justify-center">
                    <Check className="w-2.5 h-2.5" />
                  </span>
                )}
              </button>
            );
          })}
          {!currentIsMascot && (
            <div className="w-12 h-12 rounded-full border-2 border-primary-indigo overflow-hidden">
              <img
                src={avatarUrl}
                alt={displayName}
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <AuthField
          id="profile-display-name"
          name="display_name"
          label={t.settings.displayNameLabel}
          placeholder={t.settings.displayNamePlaceholder}
          icon={UserIcon}
          value={displayName}
          onChange={(val) => {
            setDisplayName(val);
            if (fieldErrors.display_name) {
              setFieldErrors((prev) => ({ ...prev, display_name: undefined }));
            }
          }}
          error={fieldErrors.display_name}
          disabled={saving}
        />

        <AuthField
          id="profile-username"
          name="username"
          label="Username"
          placeholder="username.kamu"
          icon={AtSign}
          value={username}
          onChange={(val) => {
            setUsername(val);
            if (fieldErrors.username) {
              setFieldErrors((prev) => ({ ...prev, username: undefined }));
            }
          }}
          error={fieldErrors.username}
          disabled={saving}
        />
      </div>

      {/* Email (Read-only) */}
      <div className="flex flex-col gap-1.5">
        <span className="font-headline font-bold text-xs text-deep-charcoal">
          {t.settings.emailLabel}
        </span>
        <div className="px-3.5 py-2.5 rounded-[12px] border border-border-gray bg-light-gray/70 text-sm text-muted-ink break-all">
          {initialUser.email}
        </div>
      </div>

      {/* Skill Level Selector (PB-002 integration) */}
      <div className="flex flex-col gap-2 pt-2 border-t border-border-gray">
        <div>
          <h3 className="font-headline font-bold text-sm text-deep-charcoal">
            {t.settings.skillLevelTitle}
          </h3>
          <p className="text-xs text-muted-ink mt-0.5">
            {t.settings.skillLevelSubtitle}
          </p>
        </div>

        <SkillLevelSelector
          value={skillLevel}
          onChange={setSkillLevel}
          disabled={saving}
          label={t.settings.skillLevelTitle}
        />
      </div>

      <button
        type="submit"
        disabled={saving || !hasChanges}
        className="w-full sm:w-fit px-5 py-2.5 rounded-[14px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs sm:text-sm border-b-2 border-primary-indigo-dark inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {saving ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{t.settings.saving}</span>
          </>
        ) : (
          <>
            <Save className="w-4 h-4" />
            <span>{t.settings.saveChanges}</span>
          </>
        )}
      </button>
    </form>
  );
}
