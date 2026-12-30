"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  Award,
  BookOpen,
  Brain,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Lightbulb,
  Map,
  Mic,
  RotateCcw,
  Scale,
  Sliders,
  Sparkles,
} from "lucide-react";
import { EnergyIcon } from "@/components/shared/EnergyIcon";
import { QuestIcon } from "@/components/shared/QuestIcon";
import { StreakIcon } from "@/components/shared/StreakIcon";
import { XpIcon } from "@/components/shared/XpIcon";
import type { LearningMapId } from "@/lib/progression";
import {
  SCORING_CATEGORY_ORDER,
  getCategoryWeightTotal,
  type ScoringConfigurationRecord,
} from "@/lib/scoring-config";
import { RANK_TIERS, getRankConfig, type RankId } from "@/lib/rank-config";
import { RankBadge } from "@/components/rank/RankBadge";

interface HowToPlayClientProps {
  publishedConfig: ScoringConfigurationRecord;
  aiCapabilities: {
    provider: "groq" | "gemini" | "openai" | "none";
    supportsAcousticArticulation: boolean;
  };
  userRankId: RankId;
  userXpByMap: Record<LearningMapId, number>;
}

const QUICK_NAV = [
  { id: "objective", label: "Objective" },
  { id: "challenge-works", label: "Challenge" },
  { id: "scoring-system", label: "Scoring" },
  { id: "how-ai-evaluates", label: "AI Flow" },
  { id: "earn-exp", label: "Earn EXP" },
  { id: "rank-progression", label: "Rank" },
];

const COMPETENCY_META: Record<
  LearningMapId,
  {
    name: string;
    keyword: string;
    mascotName: string;
    mascotSrc: string;
    shortDesc: string;
    detailDesc: string;
    exampleExp: number;
    cardSurface: string;
    badgeBg: string;
    ringColor: string;
    barColor: string;
    icon: typeof Lightbulb;
  }
> = {
  "understanding-problems": {
    name: "Understanding Problems",
    keyword: "Understand",
    mascotName: "Tilo",
    mascotSrc: "/images/tilo.svg",
    shortDesc: "Tangkap inti masalah, penyebab, dan dampaknya.",
    detailDesc:
      "Melatih kepekaan membedah isu di balik konten viral: menemukan persoalan utama, akar penyebab, pihak terdampak, dan relevansinya.",
    exampleExp: 80,
    cardSurface: "bg-warm-cream/85 border-soft-yellow/80",
    badgeBg: "bg-warning-soft text-deep-charcoal",
    ringColor: "ring-soft-yellow/60",
    barColor: "bg-soft-yellow",
    icon: Lightbulb,
  },
  "analyzing-perspectives": {
    name: "Analyzing Perspectives",
    keyword: "Analyze",
    mascotName: "Bibi",
    mascotSrc: "/images/bibi.svg",
    shortDesc: "Lihat berbagai sudut pandang dan susun argumen.",
    detailDesc:
      "Melatih berpikir seimbang dengan melihat sudut pandang berbeda, menguji bukti, dan menyusun kesimpulan yang dapat dipertanggungjawabkan.",
    exampleExp: 65,
    cardSurface: "bg-secondary-soft/45 border-secondary-coral/40",
    badgeBg: "bg-secondary-soft text-secondary-coral-dark",
    ringColor: "ring-secondary-coral/50",
    barColor: "bg-secondary-coral",
    icon: Scale,
  },
  speaking: {
    name: "Speaking",
    keyword: "Express",
    mascotName: "Jupi",
    mascotSrc: "/images/jupi.svg",
    shortDesc: "Sampaikan gagasanmu secara terstruktur dan jelas.",
    detailDesc:
      "Melatih keberanian berbicara secara runtut, jelas, dan selaras dengan hasil pemahaman serta analisismu dari tahap sebelumnya.",
    exampleExp: 90,
    cardSurface: "bg-primary-soft/50 border-primary-indigo/30",
    badgeBg: "bg-primary-soft text-primary-indigo",
    ringColor: "ring-primary-indigo/40",
    barColor: "bg-primary-indigo",
    icon: Mic,
  },
};

interface ChallengeStepItem {
  step: number;
  title: string;
  shortDesc: string;
  detail: string;
  tips: string[];
  accentBg: string;
  accentText: string;
}

const CHALLENGE_STEPS: ChallengeStepItem[] = [
  {
    step: 1,
    title: "Discover",
    shortDesc: "Jelajahi konten isu pilihan di Discover Feed.",
    detail:
      "Setiap postingan di Discover Feed telah dikurasi beserta konteks dan komentar pilihan sebagai bahan latihan berpikir kritis.",
    tips: [
      "Baca konteks konten & komentar pilihan terlebih dahulu.",
      "Gunakan shortcut 'Cari Kasus' untuk langsung memilih studi kasus acak.",
    ],
    accentBg: "bg-primary-soft",
    accentText: "text-primary-indigo",
  },
  {
    step: 2,
    title: "Start Challenge",
    shortDesc: "Geser postingan ke kiri dan pilih level tantangan.",
    detail:
      "Tekan & geser kartu postingan ke kiri (atau tekan Mulai) untuk masuk ke layar persiapan. Satu Challenge menggunakan 1 Energi dan mencakup seluruh Stage 1–3.",
    tips: [
      "Pilih level tantangan sesuai tingkatmu (atau level di bawahnya).",
      "Tekan Enter atau klik Mulai untuk memulai sesi.",
    ],
    accentBg: "bg-warning-soft",
    accentText: "text-deep-charcoal",
  },
  {
    step: 3,
    title: "Understand the Problem",
    shortDesc: "Identifikasi masalah utama, penyebab, pihak terdampak & dampaknya.",
    detail:
      "Di Stage 1, kamu menjawab 2 pertanyaan tertulis secara bertahap untuk membedah persoalan utama dari konten. Kamu bisa membalik kartu kapan saja untuk mengecek ulang postingan.",
    tips: [
      "Tulis dengan pemahamanmu sendiri, bukan menyalin caption.",
      "Jelaskan hubungan sebab-akibat dan siapa yang terdampak.",
    ],
    accentBg: "bg-warm-cream",
    accentText: "text-deep-charcoal",
  },
  {
    step: 4,
    title: "Analyze Perspectives",
    shortDesc: "Eksplorasi sudut pandang lain, uji argumen & buat kesimpulan.",
    detail:
      "Di Stage 2, kamu melihat isu dari berbagai sisi berbeda, menimbang bukti yang ada, lalu merumuskan pendapat pribadimu dengan alasan yang logis.",
    tips: [
      "Bandingkan minimal dua sudut pandang yang berbeda.",
      "Sertakan alasan kuat yang mendukung kesimpulanmu.",
    ],
    accentBg: "bg-secondary-soft",
    accentText: "text-secondary-coral-dark",
  },
  {
    step: 5,
    title: "Speak Your Thoughts",
    shortDesc: "Presentasikan pemikiranmu lewat rekaman suara & preview kamera.",
    detail:
      "Di Stage 3, kamera hanya berfungsi sebagai live preview (tidak pernah direkam/disimpan) dan dapat dimatikan kapan saja lewat tombol kamera di pojok kiri atas. Di mobile, tampilan kamera otomatis vertikal. Klik ikon mikrofon untuk memilih perangkat input lalu mulai merekam suaramu.",
    tips: [
      "Kamera bersifat opsional (live preview saja) — hanya suara yang direkam untuk penilaian AI.",
      "Jaga agar isi presentasimu selaras dengan jawaban tertulis Stage 1 & 2.",
    ],
    accentBg: "bg-primary-soft",
    accentText: "text-primary-indigo",
  },
  {
    step: 6,
    title: "Get Insights & EXP",
    shortDesc: "AI menilai jawabanmu, memberi feedback & menambahkan EXP.",
    detail:
      "Setelah selesai, AI mengevaluasi ketiga kompetensi berdasarkan rubrik aktif, menampilkan feedback terstruktur, lalu menambahkan EXP ke masing-masing Learning Map (serta menyalakan Daily Streak pada hari baru).",
    tips: [
      "Setiap Learning Map menerima EXP secara terpisah (EXP diberikan pada penyelesaian pertama).",
      "Jika ketiga Map sudah mencapai target, kamu dapat meningkatkan Rank di halaman Rank!",
    ],
    accentBg: "bg-tertiary-soft",
    accentText: "text-mint-dark",
  },
];

const AI_PIPELINE_NODES = [
  {
    id: "answer",
    label: "USER ANSWER",
    short: "Jawaban tertulis Stage 1–2 & rekaman suara Stage 3.",
    detail:
      "Sistem mengumpulkan seluruh jawaban tertulis Stage 1–2 dalam satu paket ringkas serta transkrip presentasi Stage 3.",
    color: "bg-warm-cream border-soft-yellow text-deep-charcoal",
  },
  {
    id: "eval",
    label: "AI EVALUATION",
    short: "AI membaca makna & penalaran — bukan hafalan kata kunci.",
    detail:
      "AI menganalisis relevansi, kelengkapan ide, kekuatan argumen, dan keselarasan makna berdasarkan konfigurasi penilaian resmi Admin.",
    color: "bg-primary-soft border-primary-indigo/40 text-primary-indigo",
  },
  {
    id: "criteria",
    label: "CRITERIA ANALYSIS",
    short: "Setiap kriteria dinilai 0–100 beserta alasan & bukti.",
    detail:
      "AI mengembalikan skor per kriteria, alasan singkat, kutipan bukti dari jawabanmu, serta aspek yang masih dapat ditingkatkan.",
    color: "bg-secondary-soft/70 border-secondary-coral/40 text-secondary-coral-dark",
  },
  {
    id: "score",
    label: "SCORE CALCULATION",
    short: "Backend menghitung skor akhir dari bobot resmi (100%).",
    detail:
      "Skor akhir setiap kompetensi dihitung ulang secara objektif di server menggunakan bobot persentase resmi dari konfigurasi aktif.",
    color: "bg-tertiary-soft border-mint-accent text-mint-dark",
  },
  {
    id: "exp",
    label: "FEEDBACK & EXP",
    short: "Feedback ditampilkan & EXP masuk ke masing-masing Map.",
    detail:
      "Hasil disimpan secara permanen bersama referensi versi penilaian, lalu EXP ditambahkan secara independen ke 3 Learning Maps.",
    color: "bg-primary-indigo border-primary-indigo text-pure-white",
  },
];

function StepVisualIllustration({ step }: { step: number }) {
  switch (step) {
    case 1:
      return (
        <div className="rounded-[18px] border border-border-gray bg-pure-white p-3.5 shadow-xs flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-full bg-primary-soft text-primary-indigo text-[10px] font-bold flex items-center justify-center">
                IG
              </span>
              <div>
                <p className="text-[11px] font-headline font-bold text-deep-charcoal">
                  @discover_feed
                </p>
                <p className="text-[10px] text-muted-ink">Isu Terkurasi Admin</p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-tertiary-soft text-mint-dark text-[10px] font-bold">
              Published
            </span>
          </div>
          <div className="h-24 rounded-[12px] bg-warm-cream border border-border-gray/80 flex items-center justify-center gap-3 px-3">
            <img src="/images/tilo.svg" alt="Tilo" className="w-10 h-10 object-contain" />
            <div className="text-left">
              <p className="font-headline font-bold text-xs text-deep-charcoal">
                Konten + Komentar Pilihan
              </p>
              <p className="text-[10px] text-muted-ink">
                Scroll &amp; pelajari konteks isu
              </p>
            </div>
          </div>
        </div>
      );
    case 2:
      return (
        <div className="rounded-[18px] border border-primary-indigo/30 bg-pure-white p-3.5 shadow-xs flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-warning-soft text-[11px] font-mono font-bold text-deep-charcoal">
              <EnergyIcon className="w-3.5 h-3.5" /> 1 Energi
            </span>
            <span className="text-[10px] font-bold text-primary-indigo">
              Geser Kiri → Mulai
            </span>
          </div>
          <div className="flex items-center justify-center gap-2 py-3">
            <span className="w-9 h-9 rounded-full bg-primary-indigo text-pure-white flex items-center justify-center">
              <Lightbulb className="w-4 h-4" />
            </span>
            <span className="w-6 h-1 rounded-full bg-border-gray" />
            <span className="w-9 h-9 rounded-full border-2 border-border-gray text-muted-ink flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </span>
            <span className="w-6 h-1 rounded-full bg-border-gray" />
            <span className="w-9 h-9 rounded-full border-2 border-border-gray text-muted-ink flex items-center justify-center">
              <Mic className="w-4 h-4" />
            </span>
          </div>
          <div className="rounded-[10px] bg-primary-indigo text-pure-white text-center py-1.5 text-xs font-headline font-bold">
            Mulai Tantangan (Enter)
          </div>
        </div>
      );
    case 3:
      return (
        <div className="rounded-[18px] border border-soft-yellow bg-warm-cream/70 p-3.5 shadow-xs flex flex-col gap-2.5">
          <div className="flex items-center gap-2.5">
            <img src="/images/tilo.svg" alt="Tilo" className="w-9 h-9 object-contain" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-muted-ink">
                Stage 1
              </p>
              <p className="font-headline font-extrabold text-xs text-deep-charcoal">
                Understanding Problems
              </p>
            </div>
          </div>
          <div className="rounded-[12px] bg-pure-white border border-border-gray p-2.5 text-[11px] text-muted-ink">
            &ldquo;I think the main problem is...&rdquo;
          </div>
          <div className="flex items-center justify-between text-[10px] text-muted-ink">
            <span>2 Pertanyaan bertahap</span>
            <span className="font-bold text-primary-indigo">Flip ke Postingan ↻</span>
          </div>
        </div>
      );
    case 4:
      return (
        <div className="rounded-[18px] border border-secondary-coral/50 bg-secondary-soft/45 p-3.5 shadow-xs flex flex-col gap-2.5">
          <div className="flex items-center gap-2.5">
            <img src="/images/bibi.svg" alt="Bibi" className="w-9 h-9 object-contain" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-secondary-coral-dark">
                Stage 2
              </p>
              <p className="font-headline font-extrabold text-xs text-deep-charcoal">
                Analyzing Perspectives
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <div className="rounded-[10px] bg-pure-white border border-border-gray p-2 text-[10px] font-semibold text-deep-charcoal">
              Sudut Pandang A
            </div>
            <div className="rounded-[10px] bg-pure-white border border-border-gray p-2 text-[10px] font-semibold text-deep-charcoal">
              Sudut Pandang B
            </div>
          </div>
          <p className="text-[10px] text-muted-ink">
            Bandingkan argumen lalu bentuk kesimpulanmu sendiri.
          </p>
        </div>
      );
    case 5:
      return (
        <div className="rounded-[18px] border border-primary-indigo/35 bg-primary-soft/45 p-3.5 shadow-xs flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <img src="/images/jupi.svg" alt="Jupi" className="w-9 h-9 object-contain" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-primary-indigo">
                  Stage 3
                </p>
                <p className="font-headline font-extrabold text-xs text-deep-charcoal">
                  Speaking
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-coral text-pure-white text-[10px] font-bold">
              ● REC
            </span>
          </div>
          <div className="rounded-[12px] bg-deep-charcoal p-3 flex items-center justify-between">
            <div className="flex items-end gap-1 h-7">
              {[40, 85, 60, 95, 50, 75, 45, 80].map((h, i) => (
                <span
                  key={i}
                  className="w-1.5 rounded-full bg-mint-accent"
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
            <span className="font-mono text-xs font-bold text-pure-white">
              01:12
            </span>
          </div>
        </div>
      );
    default:
      return (
        <div className="rounded-[18px] border border-mint-accent bg-tertiary-soft/55 p-3.5 shadow-xs flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-headline font-extrabold text-xs text-deep-charcoal">
              Well Done!
            </span>
            <span className="px-2 py-0.5 rounded-full bg-pure-white text-mint-dark font-mono text-[10px] font-bold">
              AI Evaluated
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded-[10px] bg-pure-white p-2 border border-border-gray/80">
              <p className="text-[9px] text-muted-ink">Understand</p>
              <p className="font-mono font-bold text-xs text-deep-charcoal">+80</p>
            </div>
            <div className="rounded-[10px] bg-pure-white p-2 border border-border-gray/80">
              <p className="text-[9px] text-muted-ink">Analyze</p>
              <p className="font-mono font-bold text-xs text-deep-charcoal">+65</p>
            </div>
            <div className="rounded-[10px] bg-pure-white p-2 border border-border-gray/80">
              <p className="text-[9px] text-muted-ink">Speaking</p>
              <p className="font-mono font-bold text-xs text-deep-charcoal">+90</p>
            </div>
          </div>
        </div>
      );
  }
}

export function HowToPlayClient({
  publishedConfig,
  aiCapabilities,
  userRankId,
  userXpByMap,
}: HowToPlayClientProps) {
  const [selectedObjectiveMap, setSelectedObjectiveMap] =
    useState<LearningMapId>("understanding-problems");
  const [selectedStep, setSelectedStep] = useState<number>(1);
  const [activeScoringCat, setActiveScoringCat] = useState<LearningMapId>(
    "understanding-problems"
  );
  const [expandedCriterionId, setExpandedCriterionId] = useState<string | null>(
    publishedConfig.config.categories["understanding-problems"].criteria[0]
      ?.id ?? null
  );
  const [activeAiNode, setActiveAiNode] = useState<string>("eval");
  const [selectedExpMap, setSelectedExpMap] = useState<LearningMapId>(
    "understanding-problems"
  );

  // Interactive simulator state: scores keyed by criterion id (default 80)
  const [simScores, setSimScores] = useState<Record<string, number>>({});

  const currentScoringCategory =
    publishedConfig.config.categories[activeScoringCat];
  const currentScoringWeightTotal = getCategoryWeightTotal(
    currentScoringCategory
  );

  const simulatedWeightedScore = useMemo(() => {
    const criteria = currentScoringCategory.criteria;
    let weightedSum = 0;
    let totalW = 0;
    for (const c of criteria) {
      const val = simScores[c.id] ?? 80;
      weightedSum += val * c.weight;
      totalW += c.weight;
    }
    return totalW > 0 ? Math.round(weightedSum / totalW) : 0;
  }, [currentScoringCategory, simScores]);

  const activeStepData =
    CHALLENGE_STEPS.find((s) => s.step === selectedStep) || CHALLENGE_STEPS[0];
  const activeAiNodeData =
    AI_PIPELINE_NODES.find((n) => n.id === activeAiNode) ||
    AI_PIPELINE_NODES[1];
  const currentRankConfig = getRankConfig(userRankId);

  return (
    <div className="w-full max-w-[920px] mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 lg:pb-14 flex flex-col gap-10">
      {/* Page Header */}
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-[16px] bg-primary-soft text-primary-indigo flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </span>
            <div>
              <h1 className="font-headline font-extrabold text-2xl sm:text-3xl text-deep-charcoal tracking-tight">
                How to Play
              </h1>
              <p className="text-xs sm:text-sm text-muted-ink">
                Panduan interaktif Challenge, sistem penilaian AI, EXP, dan Rank Scrolio.
              </p>
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[14px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs border-b-2 border-primary-indigo-dark transition-colors"
          >
            <Compass className="w-4 h-4" />
            <span>Mulai di Discover</span>
          </Link>
        </div>

        {/* Quick Section Anchor Pills */}
        <nav
          aria-label="Navigasi bagian How to Play"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
        >
          {QUICK_NAV.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className="px-3.5 py-1.5 rounded-full border border-border-gray bg-pure-white hover:bg-warm-cream text-xs font-headline font-bold text-deep-charcoal whitespace-nowrap transition-colors"
            >
              {item.label}
            </a>
          ))}
        </nav>
      </header>

      {/* ==================================================================== */}
      {/* SECTION 1: THE OBJECTIVE                                             */}
      {/* ==================================================================== */}
      <section id="objective" className="scroll-mt-6 flex flex-col gap-4">
        <div className="rounded-[24px] border border-border-gray bg-warm-cream/65 p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-pure-white border border-border-gray text-[11px] font-bold text-primary-indigo mb-2">
                <Sparkles className="w-3 h-3" />
                The Objective
              </span>
              <h2 className="font-headline font-extrabold text-xl sm:text-2xl text-deep-charcoal tracking-tight">
                &ldquo;Don&apos;t Just Scroll. Think.&rdquo;
              </h2>
              <p className="text-xs sm:text-sm text-muted-ink mt-1 max-w-xl">
                Ubah kebiasaan scrolling media sosial menjadi latihan singkat yang mengasah tiga kemampuan inti.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {SCORING_CATEGORY_ORDER.map((mapId) => {
              const meta = COMPETENCY_META[mapId];
              const isSelected = selectedObjectiveMap === mapId;
              return (
                <button
                  key={mapId}
                  type="button"
                  onClick={() => setSelectedObjectiveMap(mapId)}
                  className={`rounded-[20px] border p-4 text-left transition-all flex flex-col gap-3 bg-pure-white ${
                    isSelected
                      ? `ring-2 ${meta.ringColor} border-deep-charcoal/20 shadow-soft -translate-y-0.5`
                      : "border-border-gray hover:border-deep-charcoal/20"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`w-14 h-14 rounded-[16px] border p-2 flex items-center justify-center ${meta.cardSurface}`}
                    >
                      <img
                        src={meta.mascotSrc}
                        alt={`${meta.mascotName} — ${meta.name}`}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-headline font-bold ${meta.badgeBg}`}
                    >
                      {meta.mascotName} · {meta.keyword}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-headline font-extrabold text-sm text-deep-charcoal">
                      {meta.name}
                    </h3>
                    <p className="text-xs text-muted-ink mt-1 leading-relaxed">
                      {isSelected ? meta.detailDesc : meta.shortDesc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* SECTION 2: HOW CHALLENGE WORKS (Interactive 6-Step Timeline)         */}
      {/* ==================================================================== */}
      <section id="challenge-works" className="scroll-mt-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-headline font-extrabold text-xl text-deep-charcoal">
              How Challenge Works
            </h2>
            <p className="text-xs text-muted-ink mt-0.5">
              Klik setiap tahap untuk melihat cara bermain dan pratinjau alurnya.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-light-gray text-[11px] font-mono font-bold text-deep-charcoal">
            6 Steps
          </span>
        </div>

        {/* Stepper Selector Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {CHALLENGE_STEPS.map((item) => {
            const isActive = item.step === selectedStep;
            return (
              <button
                key={item.step}
                type="button"
                onClick={() => setSelectedStep(item.step)}
                className={`rounded-[16px] border p-3 text-left transition-all flex flex-col gap-1.5 ${
                  isActive
                    ? "border-primary-indigo bg-primary-soft/55 shadow-xs"
                    : "border-border-gray bg-pure-white hover:bg-light-gray/60"
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center w-6 h-6 rounded-full font-mono text-[11px] font-bold ${
                    isActive
                      ? "bg-primary-indigo text-pure-white"
                      : `${item.accentBg} ${item.accentText}`
                  }`}
                >
                  {item.step}
                </span>
                <p className="font-headline font-bold text-xs text-deep-charcoal leading-snug">
                  {item.title}
                </p>
              </button>
            );
          })}
        </div>

        {/* Active Step Detail Card */}
        <div className="rounded-[22px] border border-border-gray bg-pure-white p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center shadow-xs">
          <div className="md:col-span-7 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <span
                className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold ${activeStepData.accentBg} ${activeStepData.accentText}`}
              >
                STEP {activeStepData.step} OF 6
              </span>
              <h3 className="font-headline font-extrabold text-lg text-deep-charcoal">
                {activeStepData.title}
              </h3>
            </div>

            <p className="text-sm text-deep-charcoal/90 leading-relaxed">
              {activeStepData.detail}
            </p>

            <ul className="flex flex-col gap-1.5">
              {activeStepData.tips.map((tip, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 text-xs text-muted-ink"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-mint-dark shrink-0 mt-0.5" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={selectedStep <= 1}
                onClick={() => setSelectedStep((s) => Math.max(1, s - 1))}
                className="px-3 py-1.5 rounded-[10px] border border-border-gray text-xs font-headline font-bold text-deep-charcoal hover:bg-light-gray disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={selectedStep >= 6}
                onClick={() => setSelectedStep((s) => Math.min(6, s + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[10px] bg-primary-indigo text-pure-white text-xs font-headline font-bold hover:bg-primary-indigo-dark disabled:opacity-40"
              >
                <span>Tahap Berikutnya</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="md:col-span-5">
            <StepVisualIllustration step={activeStepData.step} />
          </div>
        </div>

        {/* Essential Challenge Rules (Retry, Resume Timer, Energy, Camera Privacy) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex items-start gap-3">
            <span className="w-9 h-9 rounded-[12px] bg-warning-soft text-deep-charcoal flex items-center justify-center shrink-0">
              <RotateCcw className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="font-headline font-extrabold text-xs text-deep-charcoal">
                Aturan Retry (Penilaian Saja · +0 XP)
              </p>
              <p className="text-xs text-muted-ink mt-1 leading-relaxed">
                Jika membuka kembali tantangan yang sudah pernah selesai, kamu akan melihat ringkasan EXP &amp; skor sebelumnya. Kamu tetap bisa memilih <strong>Retry</strong> untuk latihan dan mendapatkan evaluasi AI baru tanpa tambahan EXP.
              </p>
            </div>
          </div>

          <div className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex items-start gap-3">
            <span className="w-9 h-9 rounded-[12px] bg-primary-soft text-primary-indigo flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="font-headline font-extrabold text-xs text-deep-charcoal">
                Lanjutkan Tantangan &amp; Timer Real-Time
              </p>
              <p className="text-xs text-muted-ink mt-1 leading-relaxed">
                Keluar sebelum selesai? Saat kembali ke Home/Discover, pop-up <strong>Lanjutkan Tantangan</strong> muncul dengan sisa waktu yang mengikuti timer asli sesi. Jika waktu habis, sesi otomatis berakhir.
              </p>
            </div>
          </div>

          <div className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex items-start gap-3">
            <span className="w-9 h-9 rounded-[12px] bg-tertiary-soft text-mint-dark flex items-center justify-center shrink-0">
              <EnergyIcon className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="font-headline font-extrabold text-xs text-deep-charcoal">
                Sistem Energi (Maks. 5 Energi)
              </p>
              <p className="text-xs text-muted-ink mt-1 leading-relaxed">
                Setiap tantangan baru memakai <strong>1 Energi</strong> dan mencakup Stage 1–3. Energi pulih otomatis berbasis waktu server tanpa perlu refresh manual.
              </p>
            </div>
          </div>

          <div className="rounded-[18px] border border-border-gray bg-pure-white p-4 flex items-start gap-3">
            <span className="w-9 h-9 rounded-[12px] bg-secondary-soft text-secondary-coral-dark flex items-center justify-center shrink-0">
              <Camera className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="font-headline font-extrabold text-xs text-deep-charcoal">
                Privasi Kamera &amp; Geser Kartu
              </p>
              <p className="text-xs text-muted-ink mt-1 leading-relaxed">
                Video kamera di Stage 3 hanya <em>live preview</em> (tidak direkam/disimpan) dan bisa dimatikan kapan saja. Selama Stage 1–3, geser tumpukan kartu untuk mengecek ulang postingan.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* SECTION 3: THE SCORING SYSTEM (Live Single Source of Truth)          */}
      {/* ==================================================================== */}
      <section id="scoring-system" className="scroll-mt-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-headline font-extrabold text-xl text-deep-charcoal">
              The Scoring System
            </h2>
            <p className="text-xs text-muted-ink mt-0.5">
              Kriteria &amp; bobot di bawah diambil langsung dari konfigurasi aktif yang digunakan AI saat menilai Challenge.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary-soft border border-mint-accent/70 text-mint-dark font-mono text-[11px] font-bold">
            <Sliders className="w-3 h-3" />
            Rubrik Aktif v{publishedConfig.versionNumber}
          </span>
        </div>

        {/* 3 Competency Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {SCORING_CATEGORY_ORDER.map((catId) => {
            const meta = COMPETENCY_META[catId];
            const cat = publishedConfig.config.categories[catId];
            const isSelected = activeScoringCat === catId;
            return (
              <button
                key={catId}
                type="button"
                onClick={() => {
                  setActiveScoringCat(catId);
                  setExpandedCriterionId(cat.criteria[0]?.id ?? null);
                }}
                className={`rounded-[18px] border p-3.5 text-left transition-all flex items-center gap-3 ${
                  isSelected
                    ? `bg-pure-white ring-2 ${meta.ringColor} border-deep-charcoal/20 shadow-xs`
                    : "bg-pure-white border-border-gray hover:bg-light-gray/40"
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-[12px] border p-1.5 flex items-center justify-center shrink-0 ${meta.cardSurface}`}
                >
                  <img
                    src={meta.mascotSrc}
                    alt={meta.mascotName}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-headline font-extrabold text-xs text-deep-charcoal truncate">
                    {cat.name}
                  </p>
                  <p className="text-[11px] text-muted-ink">
                    {cat.criteria.length} kriteria · Total{" "}
                    {getCategoryWeightTotal(cat)}%
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Criteria Accordion */}
        <div className="rounded-[22px] border border-border-gray bg-pure-white p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border-gray">
            <p className="text-xs text-muted-ink">
              {currentScoringCategory.summary}
            </p>
            <span className="px-2.5 py-0.5 rounded-full bg-light-gray font-mono text-[11px] font-bold text-deep-charcoal shrink-0">
              Total Bobot {currentScoringWeightTotal}%
            </span>
          </div>

          {currentScoringCategory.criteria.map((criterion) => {
            const isOpen = expandedCriterionId === criterion.id;
            const meta = COMPETENCY_META[activeScoringCat];
            const isUnavailArticulation =
              activeScoringCat === "speaking" &&
              criterion.id === "sp_articulation" &&
              !aiCapabilities.supportsAcousticArticulation;

            return (
              <div
                key={criterion.id}
                className={`rounded-[16px] border transition-colors overflow-hidden ${
                  isOpen
                    ? "border-primary-indigo/40 bg-light-gray/25"
                    : "border-border-gray bg-pure-white"
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedCriterionId(isOpen ? null : criterion.id)
                  }
                  aria-expanded={isOpen}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-light-gray/40 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-mono text-xs font-bold shrink-0 ${meta.badgeBg}`}
                    >
                      {criterion.weight}%
                    </span>
                    <span className="font-headline font-bold text-sm text-deep-charcoal truncate">
                      {criterion.name}
                    </span>
                    {isUnavailArticulation && (
                      <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-warm-cream border border-soft-yellow text-[10px] font-semibold text-deep-charcoal">
                        Menunggu Analisis Audio
                      </span>
                    )}
                  </div>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-muted-ink shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-muted-ink shrink-0" />
                  )}
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 pt-2 border-t border-border-gray/70 flex flex-col gap-3 text-xs">
                    <p className="text-deep-charcoal leading-relaxed">
                      {criterion.description}
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {criterion.goodExample && (
                        <div className="rounded-[14px] bg-warm-cream/85 border border-soft-yellow/60 p-3">
                          <p className="text-[11px] font-headline font-bold text-deep-charcoal mb-1">
                            Contoh Jawaban / Performa Baik
                          </p>
                          <p className="text-deep-charcoal/90 italic leading-relaxed">
                            &ldquo;{criterion.goodExample}&rdquo;
                          </p>
                        </div>
                      )}

                      {criterion.howAiEvaluates && (
                        <div className="rounded-[14px] bg-primary-soft/45 border border-primary-indigo/20 p-3">
                          <p className="text-[11px] font-headline font-bold text-primary-indigo mb-1">
                            Bagaimana AI Mengevaluasinya
                          </p>
                          <p className="text-deep-charcoal leading-relaxed">
                            {criterion.howAiEvaluates}
                          </p>
                        </div>
                      )}
                    </div>

                    {criterion.indicators.length > 0 && (
                      <div className="rounded-[14px] bg-pure-white border border-border-gray p-3 flex flex-col gap-1.5">
                        <p className="text-[11px] font-headline font-bold text-muted-ink">
                          Indikator Penilaian (Rendah → Tinggi)
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {criterion.indicators.map((ind, idx) => (
                            <div
                              key={idx}
                              className="flex items-start gap-2 rounded-[10px] bg-light-gray/55 px-2.5 py-1.5 text-deep-charcoal"
                            >
                              <span className="w-4 h-4 rounded-full bg-pure-white border border-border-gray font-mono text-[10px] font-bold text-primary-indigo flex items-center justify-center shrink-0 mt-0.5">
                                {idx + 1}
                              </span>
                              <span>{ind}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* Interactive Live Score & EXP Simulator using EXACT published weights */}
          <div className="mt-2 rounded-[18px] border border-primary-indigo/25 bg-primary-soft/30 p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-headline font-extrabold text-xs text-deep-charcoal">
                  Simulasi Skor Berbobot — {currentScoringCategory.name}
                </p>
                <p className="text-[11px] text-muted-ink">
                  Geser slider di bawah untuk melihat bagaimana bobot aktif menentukan Skor &amp; EXP.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-pure-white border border-border-gray font-mono text-xs font-bold text-deep-charcoal">
                  Skor: {simulatedWeightedScore}/100
                </span>
                <span className="px-3 py-1 rounded-full bg-primary-indigo text-pure-white font-mono text-xs font-bold">
                  +{simulatedWeightedScore} EXP
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentScoringCategory.criteria.map((c) => {
                const val = simScores[c.id] ?? 80;
                return (
                  <label
                    key={`sim_${c.id}`}
                    className="rounded-[12px] bg-pure-white border border-border-gray px-3 py-2 flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-deep-charcoal truncate pr-2">
                        {c.name} ({c.weight}%)
                      </span>
                      <span className="font-mono font-bold text-primary-indigo">
                        {val}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={val}
                      onChange={(e) =>
                        setSimScores((prev) => ({
                          ...prev,
                          [c.id]: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-primary-indigo cursor-pointer"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* SECTION 4: HOW AI EVALUATES YOU                                      */}
      {/* ==================================================================== */}
      <section id="how-ai-evaluates" className="scroll-mt-6 flex flex-col gap-4">
        <div>
          <h2 className="font-headline font-extrabold text-xl text-deep-charcoal">
            How AI Evaluates You
          </h2>
          <p className="text-xs text-muted-ink mt-0.5">
            AI menilai kualitas pemikiran dan penalaranmu — bukan sekadar mencocokkan kata kunci.
          </p>
        </div>

        {/* Visual Flow Diagram */}
        <div className="rounded-[22px] border border-border-gray bg-pure-white p-5 flex flex-col gap-4">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2">
            {AI_PIPELINE_NODES.map((node, idx) => {
              const isSelected = activeAiNode === node.id;
              return (
                <div
                  key={node.id}
                  className="flex flex-col md:flex-row items-center gap-2 flex-1"
                >
                  <button
                    type="button"
                    onClick={() => setActiveAiNode(node.id)}
                    className={`w-full rounded-[14px] border px-3 py-2.5 text-center transition-all ${
                      node.color
                    } ${
                      isSelected
                        ? "ring-2 ring-primary-indigo/40 shadow-xs scale-[1.02]"
                        : "opacity-85 hover:opacity-100"
                    }`}
                  >
                    <p className="font-mono font-bold text-[11px] tracking-wide">
                      {node.label}
                    </p>
                  </button>
                  {idx < AI_PIPELINE_NODES.length - 1 && (
                    <>
                      <ArrowDown className="w-4 h-4 text-muted-ink md:hidden shrink-0" />
                      <ArrowRight className="w-4 h-4 text-muted-ink hidden md:block shrink-0" />
                    </>
                  )}
                </div>
              );
            })}
          </div>

          <div className="rounded-[14px] bg-light-gray/60 border border-border-gray px-4 py-3 flex items-start gap-3">
            <Brain className="w-5 h-5 text-primary-indigo shrink-0 mt-0.5" />
            <div>
              <p className="font-headline font-bold text-xs text-deep-charcoal">
                {activeAiNodeData.label} — {activeAiNodeData.short}
              </p>
              <p className="text-xs text-muted-ink mt-0.5 leading-relaxed">
                {activeAiNodeData.detail}
              </p>
            </div>
          </div>

          {/* Fairness & Honest Speaking Capabilities */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-[16px] border border-border-gray bg-warm-cream/65 p-4 flex flex-col gap-2">
              <p className="font-headline font-extrabold text-xs text-deep-charcoal">
                Jawaban Alternatif Tetap Dihargai
              </p>
              <ul className="flex flex-col gap-1 text-xs text-deep-charcoal/85">
                <li>• Menilai makna, kelengkapan ide, dan hubungan antarargumen.</li>
                <li>• Perbedaan sudut pandang tidak dianggap salah selama logis.</li>
                <li>• Skor tidak ditentukan oleh panjang teks semata.</li>
              </ul>
            </div>

            <div className="rounded-[16px] border border-border-gray bg-primary-soft/35 p-4 flex flex-col gap-2">
              <p className="font-headline font-extrabold text-xs text-deep-charcoal">
                Cara Penilaian Tahap Speaking
              </p>
              <ul className="flex flex-col gap-1 text-xs text-deep-charcoal/85">
                <li>
                  • AI mengevaluasi transkrip presentasi dan konsistensi makna dengan jawaban tertulis Stage 1–2.
                </li>
                <li>
                  •{" "}
                  {aiCapabilities.supportsAcousticArticulation
                    ? "Analisis audio aktif: artikulasi & penyampaian dinilai dari sinyal audio asli."
                    : "Mode transkrip aktif: artikulasi audio tidak dikarang dari teks (dinilai hanya jika analisis audio aktif)."}
                </li>
                <li>
                  • Sistem tidak menilai ekspresi wajah ataupun bahasa tubuh.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* SECTION 5: EARN EXP                                                  */}
      {/* ==================================================================== */}
      <section id="earn-exp" className="scroll-mt-6 flex flex-col gap-4">
        <div>
          <h2 className="font-headline font-extrabold text-xl text-deep-charcoal">
            Earn EXP
          </h2>
          <p className="text-xs text-muted-ink mt-0.5">
            Setiap Challenge memberi EXP terpisah ke ketiga Learning Maps sesuai kualitas jawabanmu.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {SCORING_CATEGORY_ORDER.map((mapId) => {
            const meta = COMPETENCY_META[mapId];
            const isSelected = selectedExpMap === mapId;
            const currentXp = userXpByMap[mapId] ?? 0;

            return (
              <button
                key={`exp_${mapId}`}
                type="button"
                onClick={() => setSelectedExpMap(mapId)}
                className={`rounded-[20px] border p-4 text-left transition-all flex flex-col gap-3 bg-pure-white ${
                  isSelected
                    ? `ring-2 ${meta.ringColor} border-deep-charcoal/20 shadow-soft`
                    : "border-border-gray hover:border-deep-charcoal/20"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-11 h-11 rounded-[14px] border p-1.5 flex items-center justify-center ${meta.cardSurface}`}
                  >
                    <img
                      src={meta.mascotSrc}
                      alt={meta.mascotName}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="text-right">
                    <span className="block text-[10px] font-semibold text-muted-ink">
                      Contoh Reward
                    </span>
                    <span className="font-mono font-extrabold text-sm text-primary-indigo">
                      +{meta.exampleExp} EXP
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="font-headline font-extrabold text-sm text-deep-charcoal">
                    {meta.name}
                  </h3>
                  <p className="text-[11px] font-mono text-muted-ink mt-0.5">
                    EXP Kamu Saat Ini: <strong>{currentXp} XP</strong>
                  </p>
                </div>

                {isSelected && (
                  <p className="text-xs text-deep-charcoal/85 pt-2 border-t border-border-gray leading-relaxed">
                    {meta.detailDesc}
                  </p>
                )}
              </button>
            );
          })}
        </div>

        <div className="rounded-[18px] border border-border-gray bg-pure-white p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-mint-dark shrink-0 mt-0.5" />
            <span className="text-deep-charcoal">
              EXP masuk setelah Challenge selesai dan dinilai AI.
            </span>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-mint-dark shrink-0 mt-0.5" />
            <span className="text-deep-charcoal">
              Skor kompetensi yang lebih tinggi menghasilkan EXP lebih besar.
            </span>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-mint-dark shrink-0 mt-0.5" />
            <span className="text-deep-charcoal">
              EXP tiap Learning Map disimpan terpisah (tidak dicampur).
            </span>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-mint-dark shrink-0 mt-0.5" />
            <span className="text-deep-charcoal">
              EXP membuka progres Learning Maps &amp; syarat naik Rank.
            </span>
          </div>
        </div>

        {/* Daily Quest (XP for All) & Daily Streak Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-[20px] border border-primary-indigo/25 bg-primary-soft/30 p-4 flex items-start gap-3.5">
            <span className="w-10 h-10 rounded-[14px] bg-pure-white border border-border-gray flex items-center justify-center shrink-0">
              <QuestIcon className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-headline font-extrabold text-sm text-deep-charcoal">
                  Daily Quest — XP for All
                </p>
                <span className="px-2 py-0.5 rounded-full bg-pure-white border border-border-gray font-mono text-[10px] font-bold text-primary-indigo">
                  Reset 00.00 WIB
                </span>
              </div>
              <p className="text-xs text-deep-charcoal/85 leading-relaxed">
                Selesaikan misi harian (menyelesaikan beberapa feed berbeda &amp; misi target EXP acak di salah satu Map). Saat siap diklaim, muncul <strong>titik merah</strong> di ikon Quest — klik <strong>Claim EXP</strong> untuk langsung memberi reward ke <strong>ketiga Learning Maps sekaligus</strong>.
              </p>
            </div>
          </div>

          <div className="rounded-[20px] border border-secondary-coral/35 bg-warm-cream/75 p-4 flex items-start gap-3.5">
            <span className="w-10 h-10 rounded-[14px] bg-pure-white border border-border-gray flex items-center justify-center shrink-0">
              <StreakIcon className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-headline font-extrabold text-sm text-deep-charcoal">
                  Daily Streak &amp; Bar EXP Profil
                </p>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-pure-white border border-border-gray font-mono text-[10px] font-bold text-deep-charcoal">
                  <XpIcon className="w-3 h-3" /> Real-Time
                </span>
              </div>
              <p className="text-xs text-deep-charcoal/85 leading-relaxed">
                Selesaikan minimal 1 Challenge setiap hari untuk menyalakan <strong>Daily Streak</strong> di hari baru. Progres total EXP dan badge Rank aktifmu juga selalu tampil ringkas di kartu profil sidebar.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* SECTION 6: RANK PROGRESSION                                          */}
      {/* ==================================================================== */}
      <section id="rank-progression" className="scroll-mt-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-headline font-extrabold text-xl text-deep-charcoal">
              Rank Progression
            </h2>
            <p className="text-xs text-muted-ink mt-0.5">
              Syarat minimal XP berlaku untuk <strong>setiap Learning Map</strong> secara terpisah (bukan total gabungan).
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-primary-soft text-primary-indigo text-xs font-headline font-bold">
            Rank Kamu: {currentRankConfig.name} (Lv. {currentRankConfig.level})
          </span>
        </div>

        <div className="rounded-[22px] border border-border-gray bg-pure-white p-5 flex flex-col gap-5">
          {/* 5 Rank Tiers */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {RANK_TIERS.map((tier) => {
              const isCurrent = tier.id === currentRankConfig.id;
              const isCompleted = tier.level < currentRankConfig.level;
              const isLocked = tier.level > currentRankConfig.level;

              return (
                <div
                  key={tier.id}
                  className={`rounded-[18px] border p-3.5 flex flex-col items-center text-center gap-2 transition-all ${
                    isCurrent
                      ? "border-primary-indigo bg-primary-soft/35 ring-2 ring-primary-indigo/20"
                      : isCompleted
                      ? "border-mint-accent bg-tertiary-soft/35"
                      : "border-border-gray bg-light-gray/35"
                  }`}
                >
                  <RankBadge rank={tier.id} size="md" locked={isLocked} />
                  <div>
                    <p className="font-headline font-extrabold text-xs text-deep-charcoal">
                      {tier.name}
                    </p>
                    <p className="font-mono text-[11px] font-bold text-primary-indigo mt-0.5">
                      {tier.minXpPerMap.toLocaleString("id-ID")} XP / map
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Manual Upgrade Flow */}
          <div className="rounded-[16px] bg-warm-cream/75 border border-soft-yellow/60 p-4 flex flex-col gap-3">
            <p className="font-headline font-extrabold text-xs text-deep-charcoal">
              Cara Naik Rank (Manual Upgrade)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-[12px] bg-pure-white border border-border-gray p-3">
                <span className="font-mono font-bold text-primary-indigo">
                  01
                </span>
                <p className="font-semibold text-deep-charcoal mt-1">
                  Penuhi minimal XP di ketiga Learning Maps.
                </p>
              </div>
              <div className="rounded-[12px] bg-pure-white border border-border-gray p-3">
                <span className="font-mono font-bold text-primary-indigo">
                  02
                </span>
                <p className="font-semibold text-deep-charcoal mt-1">
                  Tombol <strong>&ldquo;Tingkatkan Rank&rdquo;</strong> muncul setelah Challenge.
                </p>
              </div>
              <div className="rounded-[12px] bg-pure-white border border-border-gray p-3">
                <span className="font-mono font-bold text-primary-indigo">
                  03
                </span>
                <p className="font-semibold text-deep-charcoal mt-1">
                  Tekan <strong>&ldquo;Naik Rank&rdquo;</strong> di halaman Rank untuk membuka Rank baru.
                </p>
              </div>
            </div>
          </div>

          {/* Action Links */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/level"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[12px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs border-b-2 border-primary-indigo-dark transition-colors"
              >
                <Award className="w-4 h-4" />
                <span>Lihat Halaman Rank</span>
              </Link>
              <Link
                href="/learning-maps"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[12px] border border-border-gray bg-pure-white hover:bg-warm-cream text-deep-charcoal font-headline font-bold text-xs transition-colors"
              >
                <Map className="w-4 h-4 text-primary-indigo" />
                <span>Buka Learning Maps</span>
              </Link>
            </div>

            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs font-headline font-bold text-primary-indigo hover:underline"
            >
              <span>Kembali ke Discover Feed</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
