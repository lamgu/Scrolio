export type TutorialValidationType =
  | "target_clicked"
  | "page_opened"
  | "detail_opened"
  | "action_completed";

export interface TutorialStepConfig {
  id: string;
  route: string;
  targetSelector: string;
  mobileTargetSelector?: string;
  title: string;
  description: string;
  instruction: string;
  validationType: TutorialValidationType;
  successMessage: string;
  fallbackNote?: string;
}

export const INTERACTIVE_TUTORIAL_STEPS: readonly TutorialStepConfig[] = [
  {
    id: "dashboard",
    route: "/",
    targetSelector: '[data-tour="dashboard-nav"]',
    mobileTargetSelector: '[data-tour="mobile-nav"]',
    title: "Mengenal Dashboard & Navigasi",
    description:
      "Ini adalah pusat navigasi Scrolio. Dari sini kamu dapat berpindah antara Discover Feed, Learning Maps, Quests, Activity, dan Settings.",
    instruction:
      "Coba klik salah satu menu navigasi yang disorot untuk mencoba alur perpindahan menu.",
    validationType: "target_clicked",
    successMessage: "Navigasi terverifikasi! Klik Next untuk melanjutkan.",
  },
  {
    id: "discover-feed",
    route: "/",
    targetSelector: '[data-tour="discover-feed"]',
    title: "Mengenal Discover Feed",
    description:
      "Discover Feed merupakan tempat kamu menemukan berbagai konten pembelajaran untuk mengembangkan kemampuan Critical Thinking dan Public Speaking.",
    instruction:
      "Coba buka detail komentar salah satu konten dengan menekan ikon Komentar pada kartu.",
    validationType: "detail_opened",
    successMessage:
      "Detail konten berhasil dibuka! Klik Next untuk melanjutkan.",
    fallbackNote:
      "Belum ada konten terpublikasi saat ini. Kamu tetap bisa melanjutkan.",
  },
  {
    id: "challenge",
    route: "/challenge",
    targetSelector: '[data-tour="challenge-ready-guide"]',
    title: "Cara Pengerjaan Tantangan (Stage 1–3)",
    description:
      "Ini adalah halaman Tantangan. Pilih level & durasi, lalu kerjakan 3 tahap secara berurutan hingga Evaluasi AI.",
    instruction:
      "Ikuti contoh pengerjaan Stage 1 → Stage 2 → Stage 3 di bawah ini hingga selesai.",
    validationType: "detail_opened",
    successMessage:
      "Contoh pengerjaan 3 tahap selesai! Sekarang kamu siap melihat di mana hasil evaluasinya tampil.",
    fallbackNote:
      "Belum ada konten tantangan tersedia, namun kamu tetap bisa melihat contoh alur pengerjaannya.",
  },
  {
    id: "evaluation-results",
    route: "/activity",
    targetSelector: '[data-tour="evaluation-history"]',
    title: "Melihat Hasil Evaluasi",
    description:
      "Halaman Activity menampilkan riwayat tantangan, perolehan XP di setiap Learning Map (Tilo, Bibi, Jupi), dan perkembangan kemampuanmu.",
    instruction:
      "Klik kartu riwayat evaluasi yang disorot (atau area ringkasan jika belum ada riwayat) untuk mengenali tampilan hasil evaluasi.",
    validationType: "action_completed",
    successMessage:
      "Bagian hasil evaluasi terverifikasi! Klik Next untuk melanjutkan.",
    fallbackNote:
      "Hasil evaluasi akan tersedia setelah kamu menyelesaikan tantangan.",
  },
  {
    id: "profile",
    route: "/settings",
    targetSelector: '[data-tour="profile-card"]',
    title: "Mengelola Profil Pengguna",
    description:
      "Di bagian Profil, kamu dapat melihat foto, nama, email, total XP, serta tingkat kemampuan belajarmu.",
    instruction:
      "Coba klik salah satu bagian profil (misalnya pilihan avatar atau tingkat kemampuan) tanpa perlu menyimpan perubahan.",
    validationType: "action_completed",
    successMessage:
      "Area pengelolaan profil terverifikasi! Klik Next untuk melanjutkan.",
  },
  {
    id: "settings",
    route: "/settings",
    targetSelector: '[data-tour="settings-preferences"]',
    title: "Pengaturan & Panduan Ulang",
    description:
      "Kamu dapat mengatur preferensi aplikasi serta membuka kembali tutorial ini kapan saja melalui menu Panduan Penggunaan Scrolio.",
    instruction:
      "Klik kartu Panduan Penggunaan Scrolio yang disorot untuk menandai bahwa kamu mengetahui lokasinya.",
    validationType: "target_clicked",
    successMessage:
      "Lokasi pengaturan tutorial terverifikasi! Klik Selesai untuk mengakhiri panduan.",
  },
] as const;
