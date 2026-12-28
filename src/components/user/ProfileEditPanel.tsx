"use client";

import { useState } from "react";
import { Edit3, X } from "lucide-react";
import type { PublicUser } from "@/lib/types";
import { ProfileSettingsForm } from "./ProfileSettingsForm";

interface ProfileEditPanelProps {
  initialUser: PublicUser;
}

export function ProfileEditPanel({ initialUser }: ProfileEditPanelProps) {
  const [editing, setEditing] = useState(false);

  return (
    <div className="flex flex-col gap-4 pt-3 border-t border-border-gray">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-headline font-bold text-xs text-deep-charcoal">
            Pengeditan Profil &amp; Level
          </p>
          <p className="text-[11px] text-muted-ink">
            Ubah avatar, nama tampilan, username, atau tingkat kemampuan belajar.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditing((prev) => !prev)}
          aria-expanded={editing}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] font-headline font-bold text-xs transition-colors shrink-0 min-h-[38px] ${
            editing
              ? "border border-border-gray bg-light-gray text-deep-charcoal hover:bg-border-gray/60"
              : "bg-primary-soft text-primary-indigo hover:bg-primary-indigo hover:text-pure-white"
          }`}
        >
          {editing ? (
            <>
              <X className="w-3.5 h-3.5" />
              <span>Tutup</span>
            </>
          ) : (
            <>
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Profil</span>
            </>
          )}
        </button>
      </div>

      {editing && (
        <div className="pt-2">
          <ProfileSettingsForm initialUser={initialUser} />
        </div>
      )}
    </div>
  );
}
