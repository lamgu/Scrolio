import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const DB_PATH = path.join(process.cwd(), "data", "scrolio.db");
const db = new DatabaseSync(DB_PATH);

const adminRow = db
  .prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1")
  .get();

if (!adminRow) {
  console.error("Admin user not found. Start the app once so base users are seeded.");
  process.exit(1);
}

const adminId = String(adminRow.id);

// Verified live public Instagram embed URLs
const VERIFIED_URLS = [
  "https://www.instagram.com/p/CUbHfhpswxt/",
  "https://www.instagram.com/reel/C4i1FBOLPHV/",
  "https://www.instagram.com/p/fA9uwTtkSN/",
  "https://www.instagram.com/p/BsOGulcndj-/",
  "https://www.instagram.com/p/DhKj5tVGHXf/",
];

const DUMMY_POSTS = [
  {
    id: "cnt_dummy_01",
    title: "Framing Visual 3 Detik: Kenapa Kita Cepat Percaya Sebelum Cek Fakta?",
    instagram_url: VERIFIED_URLS[0],
    creator_name: "@literasi.visual",
    category_id: "cat_media",
    difficulty: "Beginner",
    xp_reward: 100,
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
  },
  {
    id: "cnt_dummy_02",
    title: "Algoritma Video Pendek dan Menurunnya Daya Fokus Belajar Harian",
    instagram_url: VERIFIED_URLS[1],
    creator_name: "@teknologi.kritis",
    category_id: "cat_tech",
    difficulty: "Intermediate",
    xp_reward: 120,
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
  },
  {
    id: "cnt_dummy_03",
    title: "Ketika Foto Estetik Menggeser Esensi Pengalaman Nyata di Ruang Publik",
    instagram_url: VERIFIED_URLS[2],
    creator_name: "@budaya.scroll",
    category_id: "cat_culture",
    difficulty: "Beginner",
    xp_reward: 100,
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
  },
  {
    id: "cnt_dummy_04",
    title: "Fenomena Viral Tanpa Makna: Mengapa Hal Sederhana Bisa Memecahkan Rekor?",
    instagram_url: VERIFIED_URLS[3],
    creator_name: "@ruang.perspektif",
    category_id: "cat_culture",
    difficulty: "Intermediate",
    xp_reward: 110,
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
  },
  {
    id: "cnt_dummy_05",
    title: "Batas Etis Menggunakan AI Generatif untuk Tugas Kuliah dan Riset",
    instagram_url: VERIFIED_URLS[4],
    creator_name: "@kampus.bicara",
    category_id: "cat_tech",
    difficulty: "Advanced",
    xp_reward: 140,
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
  },
  {
    id: "cnt_dummy_06",
    title: "FOMO Tren Cepat dan Dampak Sampah Konsumsi di Kalangan Anak Muda",
    instagram_url: VERIFIED_URLS[0],
    creator_name: "@ekologi.muda",
    category_id: "cat_env",
    difficulty: "Intermediate",
    xp_reward: 120,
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
  },
  {
    id: "cnt_dummy_07",
    title: "Budaya Cancel di Media Sosial: Keadilan Publik atau Penghakiman Dini?",
    instagram_url: VERIFIED_URLS[1],
    creator_name: "@nalar.publik",
    category_id: "cat_social",
    difficulty: "Advanced",
    xp_reward: 150,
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
  },
  {
    id: "cnt_dummy_08",
    title: "Transportasi Umum vs Kendaraan Pribadi: Mengapa Transisi Masih Lambat?",
    instagram_url: VERIFIED_URLS[2],
    creator_name: "@kota.cerdas",
    category_id: "cat_social",
    difficulty: "Beginner",
    xp_reward: 100,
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
  },
  {
    id: "cnt_dummy_09",
    title: "Privasi Data Gratis: Apa Harga Sebenarnya dari Aplikasi Tanpa Biaya?",
    instagram_url: VERIFIED_URLS[3],
    creator_name: "@etika.digital",
    category_id: "cat_tech",
    difficulty: "Intermediate",
    xp_reward: 130,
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
  },
  {
    id: "cnt_dummy_10",
    title: "Berani Bicara di Depan Kamera: Mengatasi Takut Salah di Era Komentar Pedas",
    instagram_url: VERIFIED_URLS[4],
    creator_name: "@suara.generasi",
    category_id: "cat_media",
    difficulty: "Beginner",
    xp_reward: 110,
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
  },
];

const maxOrderRow = db
  .prepare("SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM contents WHERE id NOT LIKE 'cnt_dummy_%'")
  .get();
const baseOrder = Number(maxOrderRow?.max_order || 0);

const upsert = db.prepare(`
  INSERT INTO contents (
    id, title, instagram_url, thumbnail_url, creator_name, category_id,
    difficulty, context, selected_comments, challenge_questions, xp_reward,
    sort_order, created_by, status, created_at, updated_at
  ) VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    title = excluded.title,
    instagram_url = excluded.instagram_url,
    creator_name = excluded.creator_name,
    category_id = excluded.category_id,
    difficulty = excluded.difficulty,
    context = excluded.context,
    selected_comments = excluded.selected_comments,
    challenge_questions = excluded.challenge_questions,
    xp_reward = excluded.xp_reward,
    sort_order = excluded.sort_order,
    status = excluded.status,
    updated_at = excluded.updated_at
`);

const now = Date.now();
db.exec("BEGIN");
try {
  DUMMY_POSTS.forEach((p, idx) => {
    const createdAt = new Date(now - (idx + 1) * 3600 * 1000).toISOString();
    upsert.run(
      p.id,
      p.title,
      p.instagram_url,
      p.creator_name,
      p.category_id,
      p.difficulty,
      p.context,
      JSON.stringify(p.selected_comments),
      JSON.stringify(p.challenge_questions),
      p.xp_reward,
      baseOrder + idx + 1,
      adminId,
      createdAt,
      createdAt
    );
  });
  db.exec("COMMIT");
  console.log(`Seeded ${DUMMY_POSTS.length} dummy posts successfully (sort_order ${baseOrder + 1}..${baseOrder + DUMMY_POSTS.length}).`);
} catch (err) {
  db.exec("ROLLBACK");
  console.error(err);
  process.exit(1);
}
