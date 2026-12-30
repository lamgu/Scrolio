import Link from "next/link";
import { redirect } from "next/navigation";
import { Award, Clock, Compass } from "lucide-react";
import { XpIcon } from "@/components/shared/XpIcon";
import { getCurrentUser } from "@/lib/auth";
import {
  getUserProgressSnapshot,
  listUserChallengeHistory,
} from "@/lib/db";
import {
  LEARNING_MAPS,
  LEARNING_MAP_IDS,
  formatDurationMMSS,
} from "@/lib/progression";
import { getServerLanguage } from "@/lib/i18n-server";
import { getLocaleCode, pickText, UI_TEXT } from "@/lib/i18n";
import { getRankConfig } from "@/lib/rank-config";
import { AnimatedMascotTrio } from "@/components/shared/AnimatedMascot";

export const dynamic = "force-dynamic";

function formatShortDate(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default async function ActivityPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/activity");
  }
  const lang = await getServerLanguage();
  const locale = getLocaleCode(lang);
  const t = UI_TEXT[lang];
  const snapshot = await getUserProgressSnapshot(user.id);
  const history = await listUserChallengeHistory(user.id, 20);
  return (
    <div className="w-full max-w-[600px] mx-auto flex flex-col gap-6 pb-24 lg:pb-12">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-headline font-extrabold text-2xl text-deep-charcoal">
          {t.activity.title}
        </h1>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-soft text-primary-indigo font-headline font-bold text-xs">
          <Award className="w-3.5 h-3.5" />
          {getRankConfig(snapshot.currentLevel).name}
        </span>
      </div>

      {/* Independent XP Summary Strip across the 3 Learning Maps */}
      <div className="grid grid-cols-3 gap-2.5">
        {LEARNING_MAP_IDS.map((mapId) => {
          const def = LEARNING_MAPS[mapId];
          const xp = snapshot.xpByMap[mapId];
          return (
            <Link
              key={mapId}
              href={`/learning-maps/${mapId}`}
              className={`rounded-[16px] border p-3 flex flex-col items-center gap-1.5 text-center transition-colors hover:brightness-[0.98] ${def.theme.softSurface} ${def.theme.softBorder}`}
            >
              <img
                src={def.mascotSrc}
                alt={def.mascotName}
                className="h-8 w-auto object-contain"
              />
              <span className="font-mono text-sm font-extrabold text-deep-charcoal tabular-nums">
                {xp.toLocaleString("id-ID")} XP
              </span>
              <span className="font-headline font-bold text-[10.5px] text-muted-ink truncate max-w-full">
                {def.mascotName}
              </span>
            </Link>
          );
        })}
      </div>

      {history.length === 0 ? (
        <div
          data-tour="evaluation-history"
          className="rounded-[20px] border border-border-gray bg-pure-white p-8 flex flex-col items-center text-center gap-4"
        >
          <AnimatedMascotTrio size="sm" motion="idle" />
          <p className="font-headline font-bold text-base text-deep-charcoal">
            {t.activity.emptyTitle}
          </p>
          <Link
            href="/"
            className="px-4 py-2.5 rounded-[14px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-sm transition-colors"
          >
            {t.activity.exploreDiscover}
          </Link>
        </div>
      ) : (
        <div data-tour="evaluation-history" className="flex flex-col gap-3">
          {history.map((entry) => {
            const totalXp =
              entry.xp_understanding + entry.xp_analyzing + entry.xp_speaking;
            const totalSec =
              entry.stage1_duration_sec +
              entry.stage2_duration_sec +
              entry.stage3_duration_sec;

            return (
              <div
                key={entry.id}
                className="rounded-[18px] border border-border-gray bg-pure-white shadow-card p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-xs font-bold">
                      {entry.category_name}
                    </span>
                    {entry.leveled_up && (
                      <span className="px-2.5 py-0.5 rounded-full bg-mint-accent text-mint-dark text-xs font-bold inline-flex items-center gap-1">
                        <Award className="w-3 h-3" />
                        {getRankConfig(entry.level_before).name} →{" "}
                        {getRankConfig(entry.level_after).name}
                      </span>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-deep-charcoal bg-warning-soft px-2.5 py-0.5 rounded-full tabular-nums">
                    <XpIcon className="w-3.5 h-3.5" />+{totalXp} XP
                  </span>
                </div>

                <h2 className="font-headline font-extrabold text-base text-deep-charcoal leading-snug">
                  {entry.challenge_title}
                </h2>

                {/* Independent XP breakdown per Learning Map */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-[12px] bg-primary-soft/70 px-2.5 py-1.5 flex items-center justify-between text-[11px] font-mono">
                    <span className="font-headline font-bold text-primary-indigo">
                      Tilo
                    </span>
                    <span className="font-bold text-deep-charcoal tabular-nums">
                      +{entry.xp_understanding}
                    </span>
                  </div>
                  <div className="rounded-[12px] bg-secondary-soft/80 px-2.5 py-1.5 flex items-center justify-between text-[11px] font-mono">
                    <span className="font-headline font-bold text-secondary-coral-dark">
                      Bibi
                    </span>
                    <span className="font-bold text-deep-charcoal tabular-nums">
                      +{entry.xp_analyzing}
                    </span>
                  </div>
                  <div className="rounded-[12px] bg-warm-cream px-2.5 py-1.5 flex items-center justify-between text-[11px] font-mono">
                    <span className="font-headline font-bold text-deep-charcoal">
                      Jupi
                    </span>
                    <span className="font-bold text-deep-charcoal tabular-nums">
                      +{entry.xp_speaking}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-subtle-ink pt-1 border-t border-border-gray/70 font-mono">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {formatDurationMMSS(totalSec)} (
                    {formatDurationMMSS(entry.stage1_duration_sec)} /{" "}
                    {formatDurationMMSS(entry.stage2_duration_sec)} /{" "}
                    {formatDurationMMSS(entry.stage3_duration_sec)})
                  </span>
                  <span>{formatShortDate(entry.completed_at, locale)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Link
        href="/"
        className="w-fit inline-flex items-center gap-2 px-4 py-2.5 rounded-[14px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-sm transition-colors"
      >
        <Compass className="w-4 h-4" />
        <span>{pickText(lang, "Kembali ke Discover", "Back to Discover")}</span>
      </Link>
    </div>
  );
}
