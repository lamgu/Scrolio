import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { COMPETENCIES } from "@/lib/competencies";

export default function LearningMapsPage() {
  return (
    <div className="w-full max-w-[600px] mx-auto flex flex-col gap-6 pb-20 lg:pb-12">
      <div>
        <h1 className="font-headline font-extrabold text-2xl text-deep-charcoal">
          Learning Maps
        </h1>
        <p className="text-sm text-muted-ink mt-1">
          Tiga kompetensi inti Scrolio yang berkembang secara independen berdasarkan
          hasil latihan Critical Thinking dan Public Speaking kamu.
        </p>
      </div>

      <div className="flex flex-col gap-4">
        {COMPETENCIES.map((comp) => (
          <Link
            key={comp.slug}
            href={`/learning-maps/${comp.slug}`}
            className={`group rounded-[20px] border-2 border-b-4 ${comp.bgClass} ${comp.borderClass} p-4 flex items-center gap-4 transition-transform active:translate-y-0.5`}
          >
            <img
              src={comp.mascotSrc}
              alt={comp.name}
              className="w-20 h-20 rounded-[16px] object-cover bg-pure-white border border-pure-white shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-semibold ${comp.pillClass}`}
                >
                  Level {comp.level}
                </span>
                <span className="font-mono text-xs text-muted-ink tabular-nums">
                  {comp.xpLabel}
                </span>
              </div>
              <h2 className="font-headline font-extrabold text-lg text-deep-charcoal mt-1">
                {comp.name}
              </h2>
              <p className="text-xs text-muted-ink mt-1 leading-relaxed">
                {comp.description}
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <div className="flex-1 h-2 rounded-full bg-pure-white overflow-hidden">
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
            <ArrowRight className="w-5 h-5 text-muted-ink group-hover:text-deep-charcoal group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>
        ))}
      </div>
    </div>
  );
}
