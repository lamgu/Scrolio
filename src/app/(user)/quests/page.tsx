import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Sparkles, Trophy } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getUserQuests } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function QuestsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/quests");
  }
  const quests = getUserQuests(user.id);

  return (
    <div className="w-full max-w-[600px] mx-auto flex flex-col gap-6 pb-20 lg:pb-12">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-headline font-extrabold text-2xl text-deep-charcoal">
            Daily Quests
          </h1>
          <p className="text-sm text-muted-ink mt-1">
            Selesaikan misi harian untuk mengumpulkan XP dan menjaga streak belajar kamu.
          </p>
        </div>
        <span className="w-11 h-11 rounded-[14px] bg-primary-soft text-primary-indigo flex items-center justify-center shrink-0">
          <Trophy className="w-5 h-5" />
        </span>
      </div>

      <div className="flex flex-col gap-3">
        {quests.map((quest) => {
          const pct = Math.min(100, Math.round((quest.progress / quest.target) * 100));
          return (
            <div
              key={quest.id}
              className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline font-bold text-base text-deep-charcoal">
                  {quest.title}
                </h2>
                {quest.completed ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-mint-accent text-deep-charcoal text-xs font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-mint-dark" />
                    Selesai
                  </span>
                ) : (
                  <span className="font-mono text-sm font-semibold text-primary-indigo tabular-nums">
                    {quest.progress}/{quest.target}
                  </span>
                )}
              </div>

              <div className="w-full h-2.5 rounded-full bg-light-gray overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    quest.completed
                      ? "bg-mint-accent"
                      : quest.accent === "yellow"
                      ? "bg-soft-yellow"
                      : "bg-primary-indigo"
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs text-muted-ink">
                <span className="inline-flex items-center gap-1 font-semibold text-deep-charcoal">
                  <Sparkles className="w-3.5 h-3.5 text-primary-indigo" />
                  +{quest.xp_reward} XP
                </span>
                {!quest.completed && (
                  <Link href="/" className="font-bold text-primary-indigo hover:underline">
                    Kerjakan di Discover
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
