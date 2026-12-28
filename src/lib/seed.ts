import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { buildDefaultAssessmentConfig } from "./assessment-config";

function hashDevPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

interface SeedContentSpec {
  id: string;
  title: string;
  instagram_url: string;
  thumbnail_url: string;
  creator_name: string;
  category_id: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  context: string;
  selected_comments: { author: string; perspective: string; text: string }[];
  challenge_questions: string[];
  xp_reward: number;
  sort_order: number;
  status: "published" | "draft";
}

const INITIAL_CURATED_CONTENTS: readonly SeedContentSpec[] = [
  {
    id: "cnt_dummy_01",
    title:
      "Framing Visual 3 Detik: Kenapa Kita Cepat Percaya Sebelum Cek Fakta?",
    instagram_url: "https://www.instagram.com/p/CUbHfhpswxt/",
    thumbnail_url: "",
    creator_name: "@literasi.visual",
    category_id: "cat_media",
    difficulty: "Beginner",
    context:
      "Potongan gambar dan judul pendek di media sosial sering membentuk opini sebelum audiens membaca konteks penuhnya. Evaluasi bagaimana framing visual memengaruhi keputusan berpikir kita.",
    selected_comments: [
      {
        author: "nadia.rahma",
        perspective: "Kritis",
        text: "Sering banget orang cuma baca teks besar di slide pertama terus langsung emosi di kolom komentar tanpa cek sumber aslinya.",
      },
      {
        author: "rafi_pratama",
        perspective: "Pro Ringkas",
        text: "Format singkat sebenarnya membantu generasi sibuk menangkap isu cepat, asalkan kreator mencantumkan rujukan di akhir.",
      },
      {
        author: "bagas.wijaya",
        perspective: "Alternatif",
        text: "Solusinya bukan melarang konten singkat, tapi biasakan berhenti 10 detik untuk membandingkan minimal dua sumber berbeda.",
      },
    ],
    challenge_questions: [
      "Bagian mana dari postingan ini yang paling memengaruhi impresi pertama audiens?",
      "Informasi apa yang perlu diverifikasi sebelum menyimpulkan isi konten?",
    ],
    xp_reward: 100,
    sort_order: 1,
    status: "published",
  },
  {
    id: "cnt_dummy_02",
    title: "Algoritma Video Pendek dan Menurunnya Daya Fokus Belajar Harian",
    instagram_url: "https://www.instagram.com/reel/C4i1FBOLPHV/",
    thumbnail_url: "",
    creator_name: "@teknologi.kritis",
    category_id: "cat_tech",
    difficulty: "Intermediate",
    context:
      "Sistem rekomendasi dirancang memaksimalkan waktu tonton lewat video cepat berdurasi di bawah satu menit. Diskusikan dampak kebiasaan scrolling tanpa jeda terhadap kemampuan analisis mendalam.",
    selected_comments: [
      {
        author: "salsa.kirana",
        perspective: "Kontra",
        text: "Aku merasa makin susah baca artikel lebih dari 5 menit gara-gara otak sudah terbiasa dapat hiburan instan tiap 15 detik.",
      },
      {
        author: "dimas_adi",
        perspective: "Pro",
        text: "Nggak selalu buruk kok, banyak materi sains dan bahasa asing yang justru pertama kali aku kenal lewat video pendek.",
      },
      {
        author: "fajar.nugroho",
        perspective: "Solusi",
        text: "Kuncinya di niat konsumsi: jadikan video pendek sebagai pemicu rasa ingin tahu, bukan sumber belajar satu-satunya.",
      },
    ],
    challenge_questions: [
      "Apa perbedaan konsumsi konten pasif dan aktif saat menonton video pendek?",
      "Strategi apa yang paling realistis untuk menjaga fokus di era algoritma?",
    ],
    xp_reward: 120,
    sort_order: 2,
    status: "published",
  },
  {
    id: "cnt_dummy_03",
    title:
      "Ketika Foto Estetik Menggeser Esensi Pengalaman Nyata di Ruang Publik",
    instagram_url: "https://www.instagram.com/p/fA9uwTtkSN/",
    thumbnail_url: "",
    creator_name: "@budaya.scroll",
    category_id: "cat_culture",
    difficulty: "Beginner",
    context:
      "Banyak tempat wisata dan ruang publik kini dipadati pengunjung yang lebih fokus mengambil foto untuk unggahan dibanding menikmati suasana sekitar.",
    selected_comments: [
      {
        author: "clara.putri",
        perspective: "Kritis",
        text: "Kadang kasihan lihat orang datang jauh-jauh tapi 90% waktunya habis buat cari angle foto demi validasi likes.",
      },
      {
        author: "hendra_k",
        perspective: "Pro",
        text: "Di sisi lain, dokumentasi estetik dari pengunjung bikin UMKM dan wisata lokal ikut viral lalu ekonominya naik.",
      },
      {
        author: "melati.s",
        perspective: "Seimbang",
        text: "Boleh banget foto-foto untuk kenangan, asal tetap menghormati kenyamanan pengunjung lain dan aturan tempatnya.",
      },
    ],
    challenge_questions: [
      "Apakah tren konten visual lebih banyak membawa manfaat ekonomi atau degradasi etika ruang publik?",
      "Bagaimana menyeimbangkan dokumentasi digital dengan pengalaman langsung?",
    ],
    xp_reward: 100,
    sort_order: 3,
    status: "published",
  },
  {
    id: "cnt_dummy_04",
    title:
      "Fenomena Viral Tanpa Makna: Mengapa Hal Sederhana Bisa Memecahkan Rekor?",
    instagram_url: "https://www.instagram.com/p/BsOGulcndj-/",
    thumbnail_url: "",
    creator_name: "@ruang.perspektif",
    category_id: "cat_culture",
    difficulty: "Intermediate",
    context:
      "Sebuah unggahan sangat sederhana pernah menjadi yang paling banyak disukai di dunia karena dorongan kolektif komunitas internet. Pelajari psikologi kerumunan di balik tren viral.",
    selected_comments: [
      {
        author: "arya.kusuma",
        perspective: "Analisis",
        text: "Ini bukti bahwa di media sosial, rasa ikut bagian dari gerakan bareng sering lebih kuat daripada kualitas kontennya sendiri.",
      },
      {
        author: "tania_l",
        perspective: "Kritis",
        text: "Kalau perhatian jutaan orang bisa digerakkan secepat itu buat hal iseng, bayangkan dampaknya kalau dipakai untuk hoaks.",
      },
      {
        author: "rizky.m",
        perspective: "Optimis",
        text: "Justru ini peluang besar: kampanye sosial dan lingkungan bisa belajar pola partisipasi komunitas yang ringan dan menyenangkan.",
      },
    ],
    challenge_questions: [
      "Faktor psikologis apa yang membuat orang ikut mendukung tren viral secara massal?",
      "Apa risiko dan peluang dari efek kerumunan digital seperti ini?",
    ],
    xp_reward: 110,
    sort_order: 4,
    status: "published",
  },
  {
    id: "cnt_dummy_05",
    title:
      "Batas Etis Menggunakan AI Generatif untuk Tugas Kuliah dan Riset",
    instagram_url: "https://www.instagram.com/p/DhKj5tVGHXf/",
    thumbnail_url: "",
    creator_name: "@kampus.bicara",
    category_id: "cat_tech",
    difficulty: "Advanced",
    context:
      "Penggunaan AI untuk menyusun kerangka esai hingga merangkum jurnal semakin lumrah di kalangan pelajar. Di mana batas yang sehat antara alat bantu berpikir dan plagiarisme?",
    selected_comments: [
      {
        author: "putri.amalia",
        perspective: "Pro AI",
        text: "AI itu kayak kalkulator untuk menulis; melarang total justru bikin mahasiswa tertinggal dari tuntutan dunia kerja.",
      },
      {
        author: "bima_santoso",
        perspective: "Kontra",
        text: "Kalau kerangka argumen sampai kalimatnya diketik AI semua, kapan mahasiswa melatih kemampuan berpikir kritisnya sendiri?",
      },
      {
        author: "dewi.lestari",
        perspective: "Regulasi",
        text: "Kampus perlu aturan transparan: boleh pakai AI untuk brainstorming, tapi wajib melampirkan proses verifikasi dan argumen pribadi.",
      },
    ],
    challenge_questions: [
      "Indikator apa yang membedakan penggunaan AI sebagai asisten belajar vs menggantikan proses berpikir?",
      "Aturan kampus seperti apa yang adil bagi dosen dan mahasiswa?",
    ],
    xp_reward: 140,
    sort_order: 5,
    status: "published",
  },
  {
    id: "cnt_dummy_06",
    title:
      "FOMO Tren Cepat dan Dampak Sampah Konsumsi di Kalangan Anak Muda",
    instagram_url: "https://www.instagram.com/p/CUbHfhpswxt/",
    thumbnail_url: "",
    creator_name: "@ekologi.muda",
    category_id: "cat_env",
    difficulty: "Intermediate",
    context:
      "Siklus tren belanja yang berganti setiap beberapa minggu mendorong pembelian impulsif. Evaluasi benturan antara gaya hidup digital, pertumbuhan brand lokal, dan beban limbah.",
    selected_comments: [
      {
        author: "alya.n",
        perspective: "Lingkungan",
        text: "Banyak barang viral akhirnya cuma dipakai dua kali buat konten lalu berakhir numpuk jadi sampah di lemari.",
      },
      {
        author: "kevin_t",
        perspective: "Ekonomi",
        text: "Jangan lupa perputaran tren juga menghidupi banyak penjahit, desainer, dan UMKM lokal yang baru merintis.",
      },
      {
        author: "siti.marwah",
        perspective: "Solusi",
        text: "Brand lokal tetap bisa tumbuh lewat desain yang awet dipakai lama, bukan hanya mengejar barang sekali tren.",
      },
    ],
    challenge_questions: [
      "Siapa yang paling bertanggung jawab atas konsumsi impulsif: konsumen, kreator, atau produsen?",
      "Bagaimana menyusun pesan persuasif agar teman sebaya lebih sadar konsumsi?",
    ],
    xp_reward: 120,
    sort_order: 6,
    status: "published",
  },
  {
    id: "cnt_dummy_07",
    title:
      "Budaya Cancel di Media Sosial: Keadilan Publik atau Penghakiman Dini?",
    instagram_url: "https://www.instagram.com/reel/C4i1FBOLPHV/",
    thumbnail_url: "",
    creator_name: "@nalar.publik",
    category_id: "cat_social",
    difficulty: "Advanced",
    context:
      "Ketika suatu kasus viral, warganet sering langsung menjatuhkan sanksi sosial sebelum klarifikasi lengkap muncul. Analisis sisi akuntabilitas dan risiko salah sasaran.",
    selected_comments: [
      {
        author: "gilang.r",
        perspective: "Pro Akuntabilitas",
        text: "Tekanan publik di media sosial sering kali jadi satu-satunya cara agar pihak berkuasa mau bertanggung jawab cepat.",
      },
      {
        author: "intan_p",
        perspective: "Kontra",
        text: "Masalahnya kalau informasi awalnya ternyata dipelintir, reputasi korban sudah telanjur hancur dan tidak ada yang minta maaf.",
      },
      {
        author: "yusuf.h",
        perspective: "Etika",
        text: "Kritik perilaku atau kebijakannya boleh keras, tapi hindari doxing dan serangan personal sebelum fakta terverifikasi.",
      },
    ],
    challenge_questions: [
      "Bagaimana membedakan kritik publik yang konstruktif dengan perundungan massal?",
      "Prinsip apa yang harus dipegang sebelum ikut membagikan isu kontroversial?",
    ],
    xp_reward: 150,
    sort_order: 7,
    status: "published",
  },
  {
    id: "cnt_dummy_08",
    title:
      "Transportasi Umum vs Kendaraan Pribadi: Mengapa Transisi Masih Lambat?",
    instagram_url: "https://www.instagram.com/p/fA9uwTtkSN/",
    thumbnail_url: "",
    creator_name: "@kota.cerdas",
    category_id: "cat_social",
    difficulty: "Beginner",
    context:
      "Kemacetan kota besar terus dibahas setiap hari di media sosial, tetapi peralihan ke transportasi publik belum merata. Bedah akar masalah dari sisi fasilitas dan kebiasaan warga.",
    selected_comments: [
      {
        author: "farhan.z",
        perspective: "Infrastruktur",
        text: "Orang bukannya malas naik transportasi umum, tapi akses dari rumah ke halte (first-mile) masih susah dan tidak aman.",
      },
      {
        author: "rina_w",
        perspective: "Perilaku",
        text: "Di kota yang sudah ada bus nyaman pun masih banyak yang gengsi ninggalin kendaraan pribadi demi kenyamanan pintu ke pintu.",
      },
      {
        author: "aditya.p",
        perspective: "Kebijakan",
        text: "Perlu kombinasi tarif terjangkau, jadwal pasti, plus penataan parkir yang adil supaya transportasi publik jadi pilihan paling masuk akal.",
      },
    ],
    challenge_questions: [
      "Hambatan terbesar apa yang kamu temui untuk menggunakan transportasi umum di kotamu?",
      "Perbaikan prioritas mana yang paling cepat meningkatkan jumlah penumpang?",
    ],
    xp_reward: 100,
    sort_order: 8,
    status: "published",
  },
  {
    id: "cnt_dummy_09",
    title:
      "Privasi Data Gratis: Apa Harga Sebenarnya dari Aplikasi Tanpa Biaya?",
    instagram_url: "https://www.instagram.com/p/BsOGulcndj-/",
    thumbnail_url: "",
    creator_name: "@etika.digital",
    category_id: "cat_tech",
    difficulty: "Intermediate",
    context:
      "Hampir semua platform media sosial bisa dipakai gratis, namun data perilaku klik dan lokasi pengguna menjadi komoditas iklan bertarget.",
    selected_comments: [
      {
        author: "luthfi.a",
        perspective: "Kritis",
        text: "Baru ngobrol soal sepatu sebentar, tiba-tiba iklannya langsung muncul di feed. Rasanya batas privasi makin kabur.",
      },
      {
        author: "mona_s",
        perspective: "Pragmatis",
        text: "Iklan yang relevan justru memudahkan aku nemu produk yang dicari, selama data sensitif seperti keuangan tetap aman.",
      },
      {
        author: "danang.k",
        perspective: "Edukasi",
        text: "Pengguna berhak dapat tombol opt-out yang jelas, bukan kebijakan privasi 40 halaman yang mustahil dibaca orang awam.",
      },
    ],
    challenge_questions: [
      "Jenis data pribadi apa yang menurutmu tidak boleh dikumpulkan platform?",
      "Bagaimana pengguna biasa bisa melindungi jejak digitalnya sehari-hari?",
    ],
    xp_reward: 130,
    sort_order: 9,
    status: "published",
  },
  {
    id: "cnt_dummy_10",
    title:
      "Berani Bicara di Depan Kamera: Mengatasi Takut Salah di Era Komentar Pedas",
    instagram_url: "https://www.instagram.com/p/DhKj5tVGHXf/",
    thumbnail_url: "",
    creator_name: "@suara.generasi",
    category_id: "cat_media",
    difficulty: "Beginner",
    context:
      "Banyak anak muda punya gagasan bernas tetapi ragu menyampaikan pendapat secara lisan maupun di depan kamera karena takut dikritik atau dicap sok tahu.",
    selected_comments: [
      {
        author: "nabila.f",
        perspective: "Pengalaman",
        text: "Ketakutan terbesar bukan kehabisan materi, tapi takut salah ucap satu kata lalu dijadikan bahan olok-olok.",
      },
      {
        author: "reza_h",
        perspective: "Motivasi",
        text: "Mulai saja dari struktur sederhana: sebutkan masalahnya, satu alasan utama, lalu kesimpulan. Nggak harus sempurna di percobaan pertama.",
      },
      {
        author: "chika.m",
        perspective: "Lingkungan",
        text: "Ruang latihan yang aman seperti Scrolio penting banget biar kita terbiasa menerima masukan konstruktif, bukan hujatan.",
      },
    ],
    challenge_questions: [
      "Apa hambatan utama yang membuat seseorang ragu menyampaikan pendapatnya di depan umum?",
      "Bagaimana struktur 3 kalimat terbaik untuk membuka sebuah argumen?",
    ],
    xp_reward: 110,
    sort_order: 10,
    status: "published",
  },
  {
    id: "cnt_dummy_11_draft",
    title: "Ketergantungan Tengkulak dan Harga Jual Panen Petani Lokal",
    instagram_url: "https://www.instagram.com/p/CUbHfhpswxt/",
    thumbnail_url: "",
    creator_name: "@ekonomi.desa",
    category_id: "cat_social",
    difficulty: "Intermediate",
    context:
      "Banyak petani lokal kesulitan memperoleh harga jual panen yang layak karena rantai distribusi panjang, ketergantungan pada tengkulak, dan terbatasnya akses pasar langsung.",
    selected_comments: [
      {
        author: "raka.tani",
        perspective: "Lapangan",
        text: "Petani sering terpaksa jual murah karena butuh modal cepat untuk musim tanam berikutnya.",
      },
      {
        author: "dina.ekon",
        perspective: "Ekonomi",
        text: "Tengkulak sebenarnya menanggung risiko angkut dan penyimpanan, jadi solusinya perlu koperasi yang kuat.",
      },
      {
        author: "bagas.id",
        perspective: "Solusi",
        text: "Digitalisasi pasar tani bisa membantu, asal infrastruktur logistik desa juga dibenahi.",
      },
    ],
    challenge_questions: [
      "Apa masalah utama yang dialami petani dalam konten ini?",
      "Bagaimana pandangan dari sisi petani dan pelaku distribusi?",
    ],
    xp_reward: 100,
    sort_order: 11,
    status: "draft",
  },
];

/**
 * Automatic local bootstrap seed data.
 * Ensures any fresh clone (`git clone` -> `npm install` -> `npm run dev`) immediately launches
 * with demo accounts, categories, 10 published curated posts (+ 1 draft), and AI assessment configs.
 * Runs idempotently ONLY when users/contents are empty so local edits are never overwritten.
 */
export function seedDevelopmentData(db: DatabaseSync) {
  const userCount = db.prepare("SELECT COUNT(*) AS cnt FROM users").get() as {
    cnt: number;
  };

  if (userCount.cnt === 0) {
    // 1. Seed Demo Users (Regular Learner + Admin + Super Admin)
    const insertUser = db.prepare(`
      INSERT INTO users (
        id, username, display_name, email, password_hash, avatar_url,
        role, skill_level, total_xp, current_streak, onboarding_completed,
        preferred_language, email_verified
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'id', 1)
    `);

    insertUser.run(
      "usr_maya_01",
      "maya.lin",
      "Maya Lin",
      "maya@scrolio.app",
      hashDevPassword("scrolio123"),
      "/images/Jupi.svg",
      "user",
      "Beginner",
      540,
      3
    );

    insertUser.run(
      "usr_admin_01",
      "scrolio.admin",
      "Admin Scrolio",
      "admin@scrolio.app",
      hashDevPassword("admin123"),
      "/images/Tilo.svg",
      "admin",
      "Advanced",
      3480,
      12
    );

    insertUser.run(
      "usr_super_01",
      "scrolio.superadmin",
      "Super Admin Scrolio",
      "superadmin@scrolio.app",
      hashDevPassword("superadmin123"),
      "/images/Jupi.svg",
      "super_admin",
      "Advanced",
      4500,
      18
    );

    // Seed initial per-map progress so Learning Maps & Leaderboard look populated immediately
    const insertProgress = db.prepare(`
      INSERT OR IGNORE INTO user_progress (user_id, current_level) VALUES (?, ?)
    `);
    const insertMapXp = db.prepare(`
      INSERT OR IGNORE INTO learning_map_progress (user_id, map_id, total_xp, completed_nodes_json)
      VALUES (?, ?, ?, '[]')
    `);

    insertProgress.run("usr_maya_01", "Beginner");
    insertMapXp.run("usr_maya_01", "understanding-problems", 180);
    insertMapXp.run("usr_maya_01", "analyzing-perspectives", 170);
    insertMapXp.run("usr_maya_01", "speaking", 190);

    insertProgress.run("usr_admin_01", "Advanced");
    insertMapXp.run("usr_admin_01", "understanding-problems", 1160);
    insertMapXp.run("usr_admin_01", "analyzing-perspectives", 1120);
    insertMapXp.run("usr_admin_01", "speaking", 1200);

    insertProgress.run("usr_super_01", "Expert");
    insertMapXp.run("usr_super_01", "understanding-problems", 1500);
    insertMapXp.run("usr_super_01", "analyzing-perspectives", 1500);
    insertMapXp.run("usr_super_01", "speaking", 1500);

    // 2. Seed Base Categories
    const insertCategory = db.prepare(`
      INSERT OR IGNORE INTO categories (id, name, slug, description)
      VALUES (?, ?, ?, ?)
    `);

    const categories = [
      [
        "cat_media",
        "Media Literacy",
        "media-literacy",
        "Mengevaluasi kebenaran informasi, bias media, dan visual manipulatif.",
      ],
      [
        "cat_tech",
        "Technology & AI",
        "technology-ai",
        "Dampak algoritma, kecerdasan buatan, dan privasi digital di masyarakat.",
      ],
      [
        "cat_env",
        "Environment",
        "environment",
        "Isu keberlanjutan, perubahan iklim, dan kebiasaan konsumsi harian.",
      ],
      [
        "cat_social",
        "Social Issues",
        "social-issues",
        "Fenomena sosial, pendidikan, dan kebijakan publik di sekitar kita.",
      ],
      [
        "cat_culture",
        "Digital Culture",
        "digital-culture",
        "Tren media sosial, ekonomi kreator, dan perilaku konsumsi konten.",
      ],
    ];

    for (const [id, name, slug, desc] of categories) {
      insertCategory.run(id, name, slug, desc);
    }
  }

  // 3. Seed 10 Published Curated Posts + 1 Draft + AI Assessment Configs when contents table is empty
  const contentCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM contents")
    .get() as { cnt: number };

  if (contentCount.cnt === 0) {
    const adminRow = db
      .prepare(
        "SELECT id FROM users WHERE role IN ('admin', 'super_admin') ORDER BY created_at ASC LIMIT 1"
      )
      .get() as { id?: string } | undefined;
    const authorId = adminRow?.id || "usr_admin_01";

    const insertContent = db.prepare(`
      INSERT OR IGNORE INTO contents (
        id, title, instagram_url, thumbnail_url, creator_name, category_id,
        difficulty, context, selected_comments, challenge_questions,
        xp_reward, sort_order, created_by, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertAssessmentConfig = db.prepare(`
      INSERT OR IGNORE INTO assessment_configs (content_id, config_json, updated_by)
      VALUES (?, ?, ?)
    `);

    for (const item of INITIAL_CURATED_CONTENTS) {
      insertContent.run(
        item.id,
        item.title,
        item.instagram_url,
        item.thumbnail_url,
        item.creator_name,
        item.category_id,
        item.difficulty,
        item.context,
        JSON.stringify(item.selected_comments),
        JSON.stringify(item.challenge_questions),
        item.xp_reward,
        item.sort_order,
        authorId,
        item.status
      );

      const defaultConfig = buildDefaultAssessmentConfig({
        title: item.title,
        context: item.context,
      });
      insertAssessmentConfig.run(
        item.id,
        JSON.stringify(defaultConfig),
        authorId
      );
    }
  }
}
