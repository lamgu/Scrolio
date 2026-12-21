import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Lock, Sparkles } from "lucide-react";
import { COMPETENCIES } from "@/lib/competencies";

const MILESTONES: Record<
  string,
  { title: string; status: "done" | "current" | "locked"; desc: string }[]
> = {
  "understanding-problems": [
    {
      title: "Problem Identifier",
      status: "done",
      desc: "Membedakan fakta utama dari opini dan judul sensasional.",
    },
    {
      title: "Context Explorer",
      status: "current",
      desc: "Memetakan subjek, objek, dan akar penyebab dari isu digital.",
    },
    {
      title: "Deep Understanding",
      status: "locked",
      desc: "Menghubungkan dampak jangka pendek dan sistemik dari suatu masalah.",
    },
  ],
  "analyzing-perspectives": [
    {
      title: "Perspective Finder",
      status: "done",
      desc: "Mengidentifikasi minimal dua sudut pandang berbeda dalam satu isu.",
    },
    {
      title: "Evidence Analyst",
      status: "current",
      desc: "Mengevaluasi kekuatan bukti pendukung dan asumsi tersembunyi.",
    },
    {
      title: "Critical Evaluator",
      status: "locked",
      desc: "Menyusun argumen tandingan yang adil dan berbasis data.",
    },
  ],
  speaking: [
    {
      title: "Clear Speaker",
      status: "done",
      desc: "Menyampaikan ide pokok secara jelas dalam 60 detik.",
    },
    {
      title: "Structured Speaker",
      status: "done",
      desc: "Menyusun alur masalah, bukti, perspektif, dan kesimpulan.",
    },
    {
      title: "Confident Presenter",
      status: "current",
      desc: "Mempresentasikan analisis 3 menit dengan artikulasi mantap.",
    },
  ],
};

export default async function CompetencyDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const comp = COMPETENCIES.find((c) => c.slug === slug);
  if (!comp) notFound();

  const milestones = MILESTONES[slug] || [];

  return (
    <div className="w-full max-w-[600px] mx-auto flex flex-col gap-6 pb-20 lg:pb-12">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-headline font-bold text-muted-ink hover:text-primary-indigo transition-colors w-fit"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali ke Discover Feed</span>
      </Link>

      {/* Competency Hero Card */}
      <section
        className={`rounded-[22px] border-2 border-b-4 ${comp.bgClass} ${comp.borderClass} p-5 flex flex-col sm:flex-row items-center gap-5`}
      >
        <img
          src={comp.mascotSrc}
          alt={comp.name}
          className="w-28 h-28 rounded-[18px] object-cover bg-pure-white border-2 border-pure-white shrink-0"
        />
        <div className="flex-1 text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-start gap-2">
            <span
              className={`px-2.5 py-0.5 rounded-full font-mono text-xs font-semibold ${comp.pillClass}`}
            >
              Level {comp.level}
            </span>
            <span className="font-mono text-xs text-muted-ink tabular-nums">
              {comp.xpLabel}
            </span>
          </div>
          <h1 className="font-headline font-extrabold text-2xl text-deep-charcoal mt-1.5">
            {comp.name}
          </h1>
          <p className="text-sm text-muted-ink mt-1 leading-relaxed">
            {comp.description}
          </p>
          <div className="mt-3 flex items-center gap-2.5">
            <div className="flex-1 h-2.5 rounded-full bg-pure-white overflow-hidden">
              <div
                className={`h-full rounded-full ${comp.barClass}`}
                style={{ width: `${comp.progressPct}%` }}
              />
            </div>
            <span className="font-mono text-xs font-semibold text-deep-charcoal tabular-nums">
              {comp.progressPct}%
            </span>
          </div>
        </div>
      </section>

      {/* Placeholder Milestones */}
      <section className="rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline font-extrabold text-base text-deep-charcoal">
            Milestone Roadmap
          </h2>
          <span className="px-2.5 py-0.5 rounded-full bg-warm-cream border border-border-gray text-[11px] font-semibold text-muted-ink">
            Prototype Phase 1
          </span>
        </div>

        <div className="flex flex-col gap-3">
          {milestones.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-[16px] border p-4 flex items-start gap-3.5 ${
                m.status === "current"
                  ? "border-primary-indigo bg-primary-soft/40"
                  : m.status === "done"
                  ? "border-mint-accent bg-tertiary-soft/40"
                  : "border-border-gray bg-light-gray/60 opacity-80"
              }`}
            >
              <div className="mt-0.5 shrink-0">
                {m.status === "done" ? (
                  <CheckCircle2 className="w-5 h-5 text-mint-dark" />
                ) : m.status === "current" ? (
                  <Sparkles className="w-5 h-5 text-primary-indigo" />
                ) : (
                  <Lock className="w-5 h-5 text-subtle-ink" />
                )}
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-headline font-bold text-sm text-deep-charcoal">
                    {m.title}
                  </h3>
                  <span className="text-[11px] font-semibold text-muted-ink">
                    {m.status === "done"
                      ? "Tercapai"
                      : m.status === "current"
                      ? "Sedang Dikerjakan"
                      : "Terkunci"}
                  </span>
                </div>
                <p className="text-xs text-muted-ink mt-1 leading-relaxed">
                  {m.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        <Link
          href="/"
          className="w-full py-2.5 px-4 rounded-[14px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-sm text-center border-b-2 border-primary-indigo-dark transition-colors"
        >
          Latih Kompetensi di Discover Feed
        </Link>
      </section>
    </div>
  );
}
