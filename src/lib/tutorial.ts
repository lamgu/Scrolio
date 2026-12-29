export type TutorialValidationType =
  | "informative"
  | "target_clicked"
  | "page_opened"
  | "detail_opened"
  | "action_completed";

export interface TutorialStepConfig {
  id: string;
  route: string;
  routeUrl?: string;
  targetSelector: string;
  mobileTargetSelector?: string;
  title: string;
  description: string;
  instruction: string;
  exampleAnswer?: string;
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
  // ============================================================================
  // STAGE A: MEMULAI TANTANGAN
  // ============================================================================
  {
    id: "challenge-overview",
    route: "/challenge",
    targetSelector: '[data-tour="challenge-ready-guide"]',
    title: "Mengenal Halaman Tantangan",
    description:
      "Halaman ini adalah titik awal sebelum memulai latihan. Kamu dapat melihat kesiapan 3 tahap tantangan, pilihan level kesulitan beserta durasinya, dan tombol Mulai Tantangan. Mode tutorial ini aman dan tidak memotong energi atau XP.",
    instruction:
      "Perhatikan area persiapan tantangan yang disorot, lalu klik Next untuk mencoba memilih level dan durasi.",
    validationType: "informative",
    successMessage: "Siap! Mari coba memilih level dan durasi.",
    fallbackNote:
      "Belum ada konten tantangan tersedia saat ini. Kamu tetap bisa melanjutkan.",
  },
  {
    id: "challenge-level-duration",
    route: "/challenge",
    targetSelector: '[data-tour="challenge-level-select"]',
    title: "Memilih Level dan Durasi",
    description:
      "Level menentukan kedalaman latihan dan total waktu pengerjaan untuk seluruh 3 tahap (Understanding Problems, Analyzing Perspectives, dan Speaking).",
    instruction:
      "Klik dropdown level yang disorot, lalu pilih salah satu opsi level dan durasi yang ingin kamu coba.",
    validationType: "action_completed",
    successMessage:
      "Berhasil! Pilihan level dan durasi sudah diterapkan. Klik Next untuk melanjutkan.",
    fallbackNote: "Pilihan level belum tersedia, kamu tetap bisa melanjutkan.",
  },
  {
    id: "challenge-start",
    route: "/challenge",
    targetSelector: '[data-tour="challenge-start-btn"]',
    title: "Memulai Tantangan",
    description:
      "Setelah memilih level dan durasi yang sesuai, kamu siap masuk ke sesi latihan 3 tahap.",
    instruction:
      "Klik tombol Mulai Tantangan yang disorot untuk membuka sesi latihan.",
    validationType: "action_completed",
    successMessage:
      "Berhasil! Sekarang kamu memasuki Tahap 1: Understanding Problems.",
    fallbackNote: "Tombol mulai belum tersedia, kamu tetap bisa melanjutkan.",
  },
  // ============================================================================
  // STAGE B: UNDERSTANDING PROBLEMS
  // ============================================================================
  {
    id: "stage1-intro",
    route: "/challenge",
    targetSelector: '[data-tour="stage1-card"]',
    title: "Memahami Tahap Understanding Problems",
    description:
      "Tahap pertama ini melatihmu memahami inti permasalahan dari konten yang dibaca: terdapat judul tahap, pertanyaan utama, kolom jawaban, dan tombol navigasi.",
    instruction:
      "Amati struktur kartu tahap pertama yang disorot, lalu klik Next untuk membaca soal.",
    validationType: "informative",
    successMessage: "Bagus! Mari fokus pada pertanyaan pertama.",
  },
  {
    id: "stage1-read-prompt",
    route: "/challenge",
    targetSelector: '[data-tour="question-prompt"]',
    title: "Membaca dan Memahami Soal",
    description:
      "Membaca pertanyaan dengan cermat membantumu menjawab tepat sasaran tanpa melewatkan konteks penting.",
    instruction:
      "Baca pertanyaan yang disorot dengan saksama, lalu klik teks pertanyaan tersebut untuk menandai bahwa kamu sudah memahaminya.",
    validationType: "target_clicked",
    successMessage:
      "Pertanyaan dipahami! Sekarang klik Next untuk berlatih mengisi jawaban.",
  },
  {
    id: "stage1-fill-answer",
    route: "/challenge",
    targetSelector: '[data-tour="stage1-card"]',
    title: "Mengisi Jawaban Tahap Pertama",
    description:
      "Tuliskan pemahamanmu dengan kalimat sendiri secara ringkas dan jelas, lalu tekan Continue untuk menjawab pertanyaan ke-2 dan Next Stage untuk masuk ke Tahap 2.",
    instruction:
      "Ketik jawabanmu pada kolom yang tersedia, lalu klik Continue dan Next Stage hingga berpindah ke Tahap 2.",
    exampleAnswer:
      "Masalah utamanya adalah informasi disajikan tanpa konteks lengkap sehingga pembaca mudah salah paham; pihak yang terdampak adalah pembaca yang mengambil keputusan dari judul saja.",
    validationType: "action_completed",
    successMessage:
      "Hebat! Jawaban Tahap 1 terisi dan kamu berhasil masuk ke Tahap 2: Analyzing Perspectives.",
  },
  // ============================================================================
  // STAGE C: ANALYZING PERSPECTIVES
  // ============================================================================
  {
    id: "stage2-intro",
    route: "/challenge",
    targetSelector: '[data-tour="stage2-card"]',
    title: "Mengenal Tahap Analisis Perspektif",
    description:
      "Pada tahap ini, kamu akan belajar melihat suatu permasalahan dari sudut pandang yang berbeda sebelum merumuskan pendapatmu sendiri.",
    instruction:
      "Perhatikan area pertanyaan analisis, informasi pendukung, dan kolom jawaban, lalu klik Next.",
    validationType: "informative",
    successMessage: "Mari lihat contoh analisis yang baik sebelum menulis.",
  },
  {
    id: "stage2-example",
    route: "/challenge",
    targetSelector: '[data-tour="question-prompt"]',
    title: "Memahami Contoh Analisis",
    description:
      "Perspektif yang baik menjelaskan sudut pandang pihak lain secara adil, mengapa sudut pandang itu penting, dan disertai alasan yang logis.",
    instruction:
      "Pelajari contoh analisis di bawah sebagai referensi (jangan disalin langsung), lalu klik Next untuk menulis pendapatmu sendiri.",
    exampleAnswer:
      "Dari sudut pandang pembuat konten, format singkat dibuat agar menarik perhatian cepat; namun bagi pembaca kritis, verifikasi sumber tetap penting agar tidak terjebak bias.",
    validationType: "informative",
    successMessage: "Sekarang giliranmu menuliskan analisis perspektif.",
  },
  {
    id: "stage2-fill-answer",
    route: "/challenge",
    targetSelector: '[data-tour="stage2-card"]',
    title: "Mengisi Jawaban Analisis",
    description:
      "Masukkan pendapatmu pada kolom ini. Tuliskan alasan yang mendukung pendapat tersebut agar kamu terbiasa menyampaikan gagasan secara terstruktur.",
    instruction:
      "Tuliskan jawaban analisismu pada kolom yang tersedia, lalu klik Continue dan Next Stage hingga masuk ke Tahap 3 (Speaking).",
    validationType: "action_completed",
    successMessage:
      "Luar biasa! Kamu berhasil masuk ke Tahap 3: Speaking.",
  },
  // ============================================================================
  // STAGE D: SPEAKING
  // ============================================================================
  {
    id: "stage3-intro",
    route: "/challenge",
    targetSelector: '[data-tour="stage3-card"]',
    title: "Mengenal Tahap Speaking",
    description:
      "Tahap Speaking melatih kemampuan menyampaikan gagasan secara lisan berdasarkan pemahaman dan analisis yang sudah kamu tulis, lengkap dengan batas durasi timer di bagian atas.",
    instruction:
      "Amati area kamera/preview, indikator timer, dan tombol perekaman, lalu klik Next.",
    validationType: "informative",
    successMessage: "Mari persiapkan diri dan cek mikrofon terlebih dahulu.",
  },
  {
    id: "stage3-mic-prep",
    route: "/challenge",
    targetSelector: '[data-tour="recording-mic-btn"]',
    title: "Memahami Instruksi & Cek Mikrofon",
    description:
      "Sebelum merekam: pahami topik, susun ide utama, sampaikan pendapat dengan jelas, dan perhatikan sisa durasi. Kamu dapat mengecek perangkat dan level mikrofon lewat ikon Mikrofon.",
    instruction:
      "Klik ikon Pengaturan Mikrofon yang disorot untuk melihat opsi perangkat dan indikator suara.",
    validationType: "target_clicked",
    successMessage:
      "Pengaturan mikrofon terbuka! Klik Next untuk mencoba memulai rekaman.",
  },
  {
    id: "stage3-start-record",
    route: "/challenge",
    targetSelector: '[data-tour="recording-start-btn"]',
    title: "Memulai Perekaman",
    description:
      "Saat menekan Mulai, browser mungkin meminta izin mikrofon agar suaramu bisa direkam. Jika mikrofon tidak tersedia, mode simulasi aman tetap berjalan untuk latihan.",
    instruction:
      "Klik tombol Mulai yang disorot untuk mengaktifkan perekaman suara.",
    validationType: "action_completed",
    successMessage:
      "Perekaman aktif! Indikator REC dan timer berjalan. Klik Next untuk mengenal kontrolnya.",
  },
  {
    id: "stage3-recording-controls",
    route: "/challenge",
    targetSelector: '[data-tour="recording-controls-bar"]',
    title: "Mengenal Kontrol Perekaman",
    description:
      "Selama merekam, kamu dapat melihat indikator REC & durasi di kanan atas layar, menekan tombol Jeda/Lanjutkan di sebelah kiri, atau tombol Selesai untuk mengakhiri rekaman.",
    instruction:
      "Amati kontrol perekaman yang tersedia, lalu klik Next untuk mencoba menghentikan rekaman.",
    validationType: "informative",
    successMessage: "Sekarang mari akhiri rekaman percobaanmu.",
  },
  {
    id: "stage3-stop-record",
    route: "/challenge",
    targetSelector: '[data-tour="recording-stop-btn"]',
    title: "Menghentikan Rekaman",
    description:
      "Setelah selesai menyampaikan gagasan utamamu, akhiri rekaman agar hasilnya bisa diputar kembali sebelum dikirim.",
    instruction:
      "Klik tombol Selesai yang disorot untuk menghentikan rekaman.",
    validationType: "action_completed",
    successMessage:
      "Rekaman selesai! Sekarang kamu bisa memeriksa hasil rekaman pada halaman preview.",
  },
  {
    id: "stage3-preview",
    route: "/challenge",
    targetSelector: '[data-tour="recording-preview"]',
    title: "Preview Hasil Rekaman",
    description:
      "Di sini kamu dapat memutar ulang audio rekaman untuk mengecek kejelasan suara, atau menekan Record Again jika ingin mengulang rekaman.",
    instruction:
      "Klik area pemutar audio preview yang disorot untuk memastikan hasil rekamanmu siap.",
    validationType: "action_completed",
    successMessage:
      "Preview rekaman terverifikasi! Klik Next untuk melihat langkah penyelesaian.",
  },
  {
    id: "stage3-finish",
    route: "/challenge",
    targetSelector: '[data-tour="recording-continue-btn"]',
    title: "Menyelesaikan Proses Speaking",
    description:
      "Pada tantangan reguler, menekan tombol Continue akan mengirim rekaman dan jawabanmu untuk dinilai AI serta mencatat XP. Di mode tutorial ini, rekamanmu tidak dikirim ke evaluasi reguler.",
    instruction:
      "Klik tombol Continue (atau langsung klik Next) untuk melanjutkan ke pengenalan Hasil Evaluasi.",
    validationType: "informative",
    successMessage:
      "Alur Tantangan selesai dipraktikkan! Mari lihat di mana hasil evaluasinya tampil.",
  },
  // ============================================================================
  // CLOSING APP WALKTHROUGH
  // ============================================================================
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
