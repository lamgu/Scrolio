import Link from "next/link";
import { LogIn, ShieldCheck, User } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getDefaultDemoUser } from "@/lib/db";
import {
  isOfficialMascotSvg,
  resolveMascotAvatar,
} from "@/components/shared/ScrolioMascot";
import { SoundSettingsCard } from "@/components/user/SoundSettingsCard";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const sessionUser = await getCurrentUser();
  const user = sessionUser || getDefaultDemoUser();
  const avatarSrc = user ? resolveMascotAvatar(user.avatar_url) : "/images/Jupi.svg";
  const isMascotAvatar = isOfficialMascotSvg(avatarSrc);

  return (
    <div className="w-full max-w-[600px] mx-auto flex flex-col gap-6 pb-20 lg:pb-12">
      <div>
        <h1 className="font-headline font-extrabold text-2xl text-deep-charcoal">
          Settings &amp; Profile
        </h1>
        <p className="text-sm text-muted-ink mt-1">
          Informasi akun, tingkat kemampuan, dan akses portal prototype Scrolio Phase 1.
        </p>
      </div>

      {user && (
        <section className="rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src={avatarSrc}
              alt={user.display_name}
              className={`w-14 h-14 rounded-full border-2 border-primary-soft ${
                isMascotAvatar
                  ? "object-contain p-2 bg-pure-white"
                  : "object-cover bg-warm-cream"
              }`}
            />
            <div>
              <h2 className="font-headline font-extrabold text-lg text-deep-charcoal">
                {user.display_name}
              </h2>
              <p className="text-xs text-muted-ink">
                @{user.username} • {user.email}
              </p>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="px-2.5 py-0.5 rounded-full bg-tertiary-soft text-mint-dark text-[11px] font-bold">
                  Skill: {user.skill_level}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-[11px] font-bold">
                  Role: {user.role}
                </span>
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 pt-3 border-t border-border-gray">
            <Link
              href="/login"
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-[14px] border border-border-gray bg-light-gray/60 hover:bg-warm-cream font-headline font-bold text-xs text-deep-charcoal transition-colors"
            >
              <LogIn className="w-4 h-4 text-primary-indigo" />
              <span>{sessionUser ? "Ganti Akun Pengguna" : "Login Akun Pengguna"}</span>
            </Link>

            <Link
              href={user.role === "admin" ? "/admin" : "/admin/login"}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-[14px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Buka Admin Dashboard</span>
            </Link>
          </div>
        </section>
      )}

      <SoundSettingsCard />

      <section className="rounded-[20px] border border-border-gray bg-warm-cream p-5 flex items-start gap-3">
        <User className="w-5 h-5 text-primary-indigo shrink-0 mt-0.5" />
        <div className="text-xs text-muted-ink leading-relaxed">
          <p className="font-headline font-bold text-sm text-deep-charcoal mb-1">
            Status Pengembangan Phase 1
          </p>
          Pengaturan lanjutan seperti perubahan skill level dinamis, notifikasi, dan
          preferensi privasi rekaman suara/video disiapkan untuk fase berikutnya.
        </div>
      </section>
    </div>
  );
}
