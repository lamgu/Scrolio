import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  HelpCircle,
  MessageSquare,
  Mic,
  Search,
  Sparkles,
  Video,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getContentById } from "@/lib/db";
import { InstagramEmbed } from "@/components/shared/InstagramEmbed";

export const dynamic = "force-dynamic";

export default async function ChallengePlaceholderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/challenge/${id}`)}`);
  }

  const content = getContentById(id, true);

  if (!content) {
    notFound();
  }

  return (
    <div className="w-full max-w-[600px] mx-auto flex flex-col gap-6 pb-20 lg:pb-12">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-headline font-bold text-muted-ink hover:text-primary-indigo transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Discover Feed</span>
        </Link>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-warning-soft text-deep-charcoal font-mono text-xs font-semibold tabular-nums">
          <Sparkles className="w-3.5 h-3.5" />+{content.xp_reward} XP
        </span>
      </div>

      {/* Challenge Overview Banner */}
      <section className="rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col gap-4">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-2.5 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-xs font-bold">
            {content.category_name}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-light-gray border border-border-gray text-deep-charcoal text-xs font-semibold">
            {content.difficulty}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-tertiary-soft text-mint-dark text-xs font-bold">
            Phase 1 Prototype Preview
          </span>
        </div>

        <div>
          <p className="text-xs font-semibold text-muted-ink">
            Sumber: {content.creator_name}
          </p>
          <h1 className="font-headline font-extrabold text-2xl text-deep-charcoal leading-tight mt-1">
            {content.title}
          </h1>
          <p className="text-sm text-muted-ink leading-relaxed mt-2">
            {content.context}
          </p>
        </div>

        <InstagramEmbed
          url={content.instagram_url}
          thumbnailUrl={content.thumbnail_url}
          title={content.title}
          eager
        />
      </section>

      {/* 3-Stage Critical Thinking Challenge Roadmap (Phase 2 Preview) */}
      <section className="rounded-[20px] border border-border-gray bg-warm-cream p-5 flex flex-col gap-4">
        <div>
          <h2 className="font-headline font-extrabold text-base text-deep-charcoal">
            Alur Critical Thinking Challenge (Tahap Berikutnya)
          </h2>
          <p className="text-xs text-muted-ink mt-1">
            Halaman ini adalah placeholder Phase 1. Alur interaktif 3 tahap dengan
            rekaman suara, kamera, dan AI Insight akan diaktifkan pada fase berikutnya.
          </p>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <div className="rounded-[16px] bg-pure-white border border-border-gray p-3.5 flex flex-col gap-1.5">
            <span className="w-8 h-8 rounded-[10px] bg-primary-soft text-primary-indigo flex items-center justify-center">
              <Search className="w-4 h-4" />
            </span>
            <h3 className="font-headline font-bold text-xs text-deep-charcoal mt-1">
              Explore &amp; Research
            </h3>
            <p className="text-[11px] text-muted-ink leading-relaxed">
              Amati isu, baca komentar pilihan, dan catat fakta selama 7 menit.
            </p>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-primary-indigo font-semibold mt-auto pt-1">
              <Clock className="w-3 h-3" /> 07:00
            </span>
          </div>

          <div className="rounded-[16px] bg-pure-white border border-border-gray p-3.5 flex flex-col gap-1.5">
            <span className="w-8 h-8 rounded-[10px] bg-secondary-soft text-secondary-coral-dark flex items-center justify-center">
              <Mic className="w-4 h-4" />
            </span>
            <h3 className="font-headline font-bold text-xs text-deep-charcoal mt-1">
              Think &amp; Respond
            </h3>
            <p className="text-[11px] text-muted-ink leading-relaxed">
              Jawab pertanyaan analisis kritis melalui Voice Response.
            </p>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-secondary-coral-dark font-semibold mt-auto pt-1">
              Voice Input
            </span>
          </div>

          <div className="rounded-[16px] bg-pure-white border border-border-gray p-3.5 flex flex-col gap-1.5">
            <span className="w-8 h-8 rounded-[10px] bg-tertiary-soft text-mint-dark flex items-center justify-center">
              <Video className="w-4 h-4" />
            </span>
            <h3 className="font-headline font-bold text-xs text-deep-charcoal mt-1">
              Present Perspective
            </h3>
            <p className="text-[11px] text-muted-ink leading-relaxed">
              Presentasikan kesimpulan 3 menit &amp; terima AI Insight.
            </p>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-mint-dark font-semibold mt-auto pt-1">
              <Clock className="w-3 h-3" /> 03:00
            </span>
          </div>
        </div>
      </section>

      {/* Curated Questions & Comments */}
      {content.challenge_questions.length > 0 && (
        <section className="rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-primary-indigo" />
            <h2 className="font-headline font-bold text-sm text-deep-charcoal">
              Pertanyaan Tantangan
            </h2>
          </div>
          <ol className="flex flex-col gap-2 list-decimal list-inside text-sm text-muted-ink">
            {content.challenge_questions.map((q, idx) => (
              <li key={idx} className="leading-relaxed">
                {q}
              </li>
            ))}
          </ol>
        </section>
      )}

      {content.selected_comments.length > 0 && (
        <section className="rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-secondary-coral" />
            <h2 className="font-headline font-bold text-sm text-deep-charcoal">
              Komentar Pilihan ({content.selected_comments.length})
            </h2>
          </div>
          <div className="flex flex-col gap-2.5">
            {content.selected_comments.map((comment, idx) => (
              <div
                key={idx}
                className="rounded-[14px] border border-border-gray bg-light-gray/50 p-3.5"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-headline font-bold text-xs text-deep-charcoal">
                    @{comment.author.replace(/^@/, "")}
                  </span>
                  {comment.perspective && (
                    <span className="px-2 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-[10px] font-bold">
                      {comment.perspective}
                    </span>
                  )}
                </div>
                <p className="text-sm text-muted-ink leading-relaxed">
                  &ldquo;{comment.text}&rdquo;
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
