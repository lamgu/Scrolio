import Link from "next/link";
import { redirect } from "next/navigation";
import { Clock, Sparkles } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const SAMPLE_HISTORY = [
  {
    id: "act_1",
    title: "Visual Storytelling vs. Fakta di Balik Postingan Viral",
    category: "Media Literacy",
    xp: 100,
    date: "Hari ini, 14:20",
    note: "Menyelesaikan analisis konteks & 2 perspektif komentar.",
  },
  {
    id: "act_2",
    title: "Latihan Ringkas: Menyusun Kesimpulan 60 Detik",
    category: "Speaking",
    xp: 75,
    date: "Kemarin, 19:05",
    note: "Daily Quest tercapai — Streak bertambah menjadi 5 hari.",
  },
];

export default async function ActivityPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/activity");
  }
  return (
    <div className="w-full max-w-[600px] mx-auto flex flex-col gap-6 pb-20 lg:pb-12">
      <div>
        <h1 className="font-headline font-extrabold text-2xl text-deep-charcoal">
          Activity &amp; History
        </h1>
        <p className="text-sm text-muted-ink mt-1">
          Ringkasan riwayat latihan dan konten yang pernah kamu analisis. Riwayat
          evaluasi AI lengkap akan terintegrasi pada fase berikutnya.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        {SAMPLE_HISTORY.map((entry) => (
          <div
            key={entry.id}
            className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-xs font-bold">
                {entry.category}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-deep-charcoal bg-warning-soft px-2.5 py-0.5 rounded-full tabular-nums">
                <Sparkles className="w-3 h-3" />+{entry.xp} XP
              </span>
            </div>
            <h2 className="font-headline font-bold text-base text-deep-charcoal">
              {entry.title}
            </h2>
            <p className="text-xs text-muted-ink leading-relaxed">{entry.note}</p>
            <span className="inline-flex items-center gap-1 text-[11px] text-subtle-ink pt-1">
              <Clock className="w-3 h-3" />
              {entry.date}
            </span>
          </div>
        ))}
      </div>

      <Link
        href="/"
        className="w-fit px-4 py-2.5 rounded-[14px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-sm transition-colors"
      >
        Jelajahi Konten Baru
      </Link>
    </div>
  );
}

