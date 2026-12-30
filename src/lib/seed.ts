import crypto from "node:crypto";
import type { AsyncDatabase } from "./db-client";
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
      'Diminta Buka 24 Jam, Petugas SPBU Protes ke Gubernur Bali: "Saya Bukan Robot!"',
    instagram_url: "https://www.instagram.com/reel/Degq_c6psNp/",
    thumbnail_url: "",
    creator_name: "@persepsi.id__",
    category_id: "cat_social",
    difficulty: "Beginner",
    context:
      "Sejumlah petugas perempuan SPBU di Denpasar memprotes permintaan mendadak agar SPBU beroperasi 24 jam saat antrean BBM meningkat. Diskusikan keseimbangan antara layanan publik darurat dan batas jam kerja serta hak pekerja.",
    selected_comments: [
      {
        author: "raka.nugraha",
        perspective: "Pekerja",
        text: "Layanan 24 jam boleh saja, tapi harus tambah shift dan tenaga kerja, bukan memaksa petugas yang sama lembur tanpa batas.",
      },
      {
        author: "nadia.bali",
        perspective: "Warga",
        text: "Antrean BBM memang sempat panjang banget, jadi masyarakat berharap SPBU buka lebih lama agar distribusi cepat lancar.",
      },
      {
        author: "budi.kebijakan",
        perspective: "Solusi",
        text: "Kebijakan lapangan seharusnya dibahas dulu dengan pengelola SPBU supaya jadwal shift dan insentif lembur siap sebelum diumumkan.",
      },
    ],
    challenge_questions: [
      "Apa inti keberatan petugas SPBU dalam video tersebut dan penyebab utamanya?",
      "Bagaimana cara menyeimbangkan kebutuhan layanan publik 24 jam dengan perlindungan hak pekerja?",
    ],
    xp_reward: 100,
    sort_order: 1,
    status: "published",
  },
  {
    id: "cnt_dummy_02",
    title:
      "Truk Pengangkut Ribuan Anak Ayam Terguling, Warga Kompak Turun Menyelamatkan",
    instagram_url: "https://www.instagram.com/reel/DbdRXCtoJPM/",
    thumbnail_url: "",
    creator_name: "@info.berita62",
    category_id: "cat_env",
    difficulty: "Beginner",
    context:
      "Kecelakaan truk yang mengangkut ribuan anak ayam di ruas jalan Baghdad–Diyala membuat unggas berserakan di jalanan dan mengganggu lalu lintas. Warga dan pengendara sekitar langsung berhenti untuk menyelamatkan hewan-hewan tersebut.",
    selected_comments: [
      {
        author: "maya.fauna",
        perspective: "Kesejahteraan Hewan",
        text: "Salut sama warga yang spontan bantu, tapi kejadian ini juga jadi pengingat pentingnya standar keamanan transportasi hewan hidup.",
      },
      {
        author: "dimas.logistik",
        perspective: "Logistik",
        text: "Kecelakaan di jalur distribusi bisa terjadi karena kelelahan sopir atau muatan berlebih; keselamatan pengemudi dan kargo harus sama-sama dicek.",
      },
      {
        author: "siti.peduli",
        perspective: "Sosial",
        text: "Di tengah kondisi darurat dan macet, aksi gotong royong warga menunjukkan empati masih kuat meski situasinya kacau.",
      },
    ],
    challenge_questions: [
      "Risiko apa saja yang muncul dari kecelakaan angkutan hewan hidup di jalan raya?",
      "Pelajaran apa yang bisa diambil dari respons spontan warga dan standar keselamatan logistik?",
    ],
    xp_reward: 100,
    sort_order: 2,
    status: "published",
  },
  {
    id: "cnt_dummy_03",
    title:
      "Penjual Sayur Ditipu Uang Mainan Rp50 Ribu Saat Hendak Membeli Obat",
    instagram_url: "https://www.instagram.com/p/Df1j8z8yKdZ/",
    thumbnail_url: "",
    creator_name: "@cretivox",
    category_id: "cat_social",
    difficulty: "Beginner",
    context:
      "Seorang bapak penjual sayur menjadi korban penipuan uang mainan pecahan Rp50 ribu dari pembeli. Ia baru menyadarinya saat uang tersebut ditolak apoteker ketika hendak membeli obat sesak napas.",
    selected_comments: [
      {
        author: "clara.putri",
        perspective: "Empati",
        text: "Tega banget menipu pedagang kecil yang cari nafkah harian; uang Rp50 ribu mungkin kecil bagi sebagian orang, tapi sangat berarti bagi beliau.",
      },
      {
        author: "hendra.edukasi",
        perspective: "Pencegahan",
        text: "Selain menindak pelaku, edukasi cek keaslian uang (3D) dan peredaran uang mainan yang terlalu mirip uang asli juga perlu diperketat.",
      },
      {
        author: "fajar.umkm",
        perspective: "Solusi",
        text: "Pembayaran QRIS untuk pedagang pasar bisa bantu mengurangi risiko uang palsu, tapi tetap butuh pendampingan agar ramah bagi pedagang lansia.",
      },
    ],
    challenge_questions: [
      "Mengapa pedagang kecil dan lansia lebih rentan menjadi sasaran penipuan uang mainan/palsu?",
      "Langkah pencegahan dan perlindungan apa yang paling realistis bagi pedagang tradisional?",
    ],
    xp_reward: 100,
    sort_order: 3,
    status: "published",
  },
  {
    id: "cnt_dummy_04",
    title:
      "Motor Listrik Terbakar di Parkiran: Seberapa Siap Standar Keamanan Baterai EV?",
    instagram_url: "https://www.instagram.com/reel/DfYh6GhSstO/",
    thumbnail_url: "",
    creator_name: "@poskotanetwork",
    category_id: "cat_tech",
    difficulty: "Intermediate",
    context:
      "Sebuah motor listrik Alva Cervo yang terparkir di kawasan Grand Wisata, Tambun Selatan mengalami kebakaran dari bagian bagasi hingga warga berupaya memadamkannya dengan APAR. Evaluasi tantangan keselamatan teknologi baterai kendaraan listrik.",
    selected_comments: [
      {
        author: "arya.ev",
        perspective: "Teknologi",
        text: "Insiden seperti ini harus diinvestigasi transparan—apakah murni cacat baterai, modifikasi kelistrikan, atau cara pengisian daya yang tidak sesuai standar.",
      },
      {
        author: "tania.kritis",
        perspective: "Konsumen",
        text: "Wajar kalau calon pembeli jadi ragu; produsen EV wajib terbuka soal hasil uji keamanan dan prosedur penanganan api baterai lithium.",
      },
      {
        author: "rizky.otomotif",
        perspective: "Seimbang",
        text: "Kendaraan bensin juga bisa terbakar, jadi kuncinya bukan anti-EV, melainkan standar perawatan resmi dan ketersediaan APAR khusus di area parkir.",
      },
    ],
    challenge_questions: [
      "Faktor apa saja yang perlu diverifikasi sebelum menyimpulkan penyebab kebakaran kendaraan listrik?",
      "Apa tanggung jawab produsen, pengelola parkir, dan pengguna dalam menjaga keamanan EV?",
    ],
    xp_reward: 120,
    sort_order: 4,
    status: "published",
  },
  {
    id: "cnt_dummy_05",
    title:
      "Viral Kuliner Jalanan Pakai Kursi Plastik Jadi Saringan: Hiburan atau Isu Keamanan Pangan?",
    instagram_url: "https://www.instagram.com/p/DhiSbBZHXky/",
    thumbnail_url: "",
    creator_name: "@nastopic",
    category_id: "cat_culture",
    difficulty: "Intermediate",
    context:
      "Unggahan viral yang memperlihatkan proses memasak dengan alat tidak higienis seperti kursi plastik sebagai saringan memicu komentar geli hingga hujatan warganet. Bahas standar keamanan pangan sekaligus dampak framing viral di media sosial.",
    selected_comments: [
      {
        author: "putri.gizi",
        perspective: "Kesehatan",
        text: "Plastik yang tidak food-grade dan bukan untuk panas tinggi sangat berisiko melepaskan zat kimia berbahaya ke makanan.",
      },
      {
        author: "bima.medsos",
        perspective: "Literasi Media",
        text: "Selain soal higienitas, kita juga perlu hati-hati agar konten viral seperti ini tidak berubah jadi generalisasi atau ejekan terhadap satu negara secara keseluruhan.",
      },
      {
        author: "dewi.kuliner",
        perspective: "Regulasi",
        text: "Pengawasan keamanan pangan bagi pedagang kecil memang penting, dibarengi edukasi praktis soal peralatan masak yang aman dan terjangkau.",
      },
    ],
    challenge_questions: [
      "Bahaya kesehatan apa yang muncul dari penggunaan peralatan non-food-grade dalam pengolahan makanan?",
      "Bagaimana cara mengkritisi kebersihan makanan secara objektif tanpa jatuh pada stereotip?",
    ],
    xp_reward: 110,
    sort_order: 5,
    status: "published",
  },
  {
    id: "cnt_dummy_06",
    title:
      "Imam Masjid di AS Viral Bawa Senjata Saat Dakwah: Perlindungan Diri atau Risiko Baru?",
    instagram_url: "https://www.instagram.com/p/DhcB2LoHfFz/",
    thumbnail_url: "",
    creator_name: "@nastopic",
    category_id: "cat_media",
    difficulty: "Advanced",
    context:
      "Seorang imam masjid di Baltimore, Amerika Serikat, viral karena membawa senjata laras panjang saat berdakwah sebagai bentuk kewaspadaan menyusul kekhawatiran ancaman teror terhadap rumah ibadah. Analisis isu keamanan, regulasi senjata, dan konteks lokalnya.",
    selected_comments: [
      {
        author: "gilang.konteks",
        perspective: "Konteks Hukum",
        text: "Di sebagian wilayah AS ada aturan kepemilikan senjata tertentu, dan latar belakangnya adalah rasa tidak aman akibat riwayat serangan ke rumah ibadah.",
      },
      {
        author: "intan.damai",
        perspective: "Kontra",
        text: "Meski niatnya untuk berjaga-jaga, membawa senjata di ruang ibadah justru bisa menimbulkan ketegangan baru dan rasa takut bagi jemaah maupun publik.",
      },
      {
        author: "yusuf.keamanan",
        perspective: "Alternatif",
        text: "Perlindungan rumah ibadah idealnya ditangani oleh petugas keamanan terlatih dan kerja sama dengan kepolisian setempat agar jemaah tetap merasa aman.",
      },
    ],
    challenge_questions: [
      "Mengapa memahami konteks lokal dan hukum setempat penting sebelum menilai berita dari luar negeri?",
      "Apa kelebihan dan risiko dari pengamanan mandiri dibanding pengamanan resmi di rumah ibadah?",
    ],
    xp_reward: 140,
    sort_order: 6,
    status: "published",
  },
  {
    id: "cnt_dummy_07",
    title:
      'Dikira Berjualan Sendiri, Anak Penjual Tisu Ternyata Diawasi "Atasan" dari Jauh',
    instagram_url: "https://www.instagram.com/reel/DWP_kxZCV87/",
    thumbnail_url: "",
    creator_name: "@sorotkejadian",
    category_id: "cat_social",
    difficulty: "Advanced",
    context:
      "Rekaman video memperlihatkan anak kecil yang berjualan tisu di jalanan ternyata diduga diawasi seseorang dari kejauhan. Diskusikan dilema memberi bantuan langsung di jalan dengan risiko melanggengkan eksploitasi anak.",
    selected_comments: [
      {
        author: "alya.anak",
        perspective: "Perlindungan Anak",
        text: "Kalau benar ada pihak yang mengorganisir dan mengambil hasilnya, ini bentuk eksploitasi anak yang harus segera dilaporkan ke dinas sosial atau polisi.",
      },
      {
        author: "kevin.realistis",
        perspective: "Dilema Empati",
        text: "Susah banget posisinya—kalau nggak dibeli kasihan anaknya bisa dimarahi, tapi kalau terus dikasih uang justru bikin sindikatnya makin untung.",
      },
      {
        author: "siti.solusi",
        perspective: "Solusi",
        text: "Bantuan paling aman adalah menyalurkan lewat lembaga perlindungan anak resmi atau memberi makanan langsung sambil melapor ke layanan pengaduan setempat.",
      },
    ],
    challenge_questions: [
      "Mengapa memberi uang langsung di jalan bisa menimbulkan dilema terhadap isu eksploitasi anak?",
      "Langkah konkret apa yang sebaiknya dilakukan warga dan pemerintah saat menemukan kasus serupa?",
    ],
    xp_reward: 150,
    sort_order: 7,
    status: "published",
  },
  {
    id: "cnt_dummy_08",
    title:
      "CCTV Pagar Rumah Tetangga Dijebol Tanpa Izin Demi Acara Hajatan di Indramayu",
    instagram_url: "https://www.instagram.com/reel/DhHrjdzpZJu/",
    thumbnail_url: "",
    creator_name: "@infonetizone",
    category_id: "cat_social",
    difficulty: "Intermediate",
    context:
      "Rekaman CCTV di Indramayu memperlihatkan perusakan pagar rumah warga yang diduga dilakukan tanpa izin untuk kebutuhan memasak hajatan. Pemilik rumah memilih menempuh jalur hukum karena tidak ada itikad baik untuk memperbaiki.",
    selected_comments: [
      {
        author: "farhan.hukum",
        perspective: "Hak Properti",
        text: "Acara hajatan bukan alasan untuk merusak properti orang lain tanpa izin; jalur hukum sudah tepat kalau tidak ada itikad baik bertanggung jawab.",
      },
      {
        author: "rina.sosial",
        perspective: "Mediasi",
        text: "Hidup bertetangga idealnya dimulai dari izin dan musyawarah RT/RW dulu supaya tidak sampai merusak hubungan jangka panjang.",
      },
      {
        author: "aditya.etika",
        perspective: "Etika",
        text: "Toleransi dalam budaya gotong royong harus dua arah: warga saling menghormati acara tetangga, tapi tuan rumah juga wajib menghargai batas hak milik orang lain.",
      },
    ],
    challenge_questions: [
      "Di mana batas wajar antara toleransi bertetangga dan pelanggaran hak properti pribadi?",
      "Kapan mediasi kekeluargaan cukup, dan kapan jalur hukum menjadi pilihan yang tepat?",
    ],
    xp_reward: 120,
    sort_order: 8,
    status: "published",
  },
  {
    id: "cnt_dummy_09",
    title:
      "CCTV Viral SPBU: Pemilik Mobil Mewah Lempar Uang ke Tanah di Depan Petugas",
    instagram_url: "https://www.instagram.com/reel/DXoMT1rEWTO/",
    thumbnail_url: "",
    creator_name: "@azis_docs",
    category_id: "cat_culture",
    difficulty: "Intermediate",
    context:
      "Rekaman CCTV dari sebuah SPBU di China memperlihatkan petugas wanita mengisi bensin mobil Audi hitam dengan hati-hati, namun pemilik mobil justru melempar uang ke tanah lalu pergi begitu saja. Evaluasi etika interaksi terhadap pekerja jasa.",
    selected_comments: [
      {
        author: "luthfi.etika",
        perspective: "Empati",
        text: "Sekaya apa pun seseorang, melempar uang ke tanah ke pekerja jasa adalah tindakan yang merendahkan martabat manusia.",
      },
      {
        author: "mona.kritis",
        perspective: "Cek Konteks",
        text: "Meski perilakunya jelas tidak pantas, kita tetap perlu membiasakan cek apakah video CCTV singkat seperti ini punya lanjutan atau klarifikasi resmi.",
      },
      {
        author: "danang.kerja",
        perspective: "Lingkungan Kerja",
        text: "Pekerja layanan publik sering berada di posisi rentan karena takut kehilangan pekerjaan jika membela diri; perusahaan wajib punya SOP perlindungan staf.",
      },
    ],
    challenge_questions: [
      "Mengapa pekerja sektor jasa sering kali berada dalam posisi tidak setara saat menghadapi pelanggan?",
      "Bagaimana budaya saling menghargai dan kebijakan perusahaan dapat melindungi martabat pekerja?",
    ],
    xp_reward: 130,
    sort_order: 9,
    status: "published",
  },
  {
    id: "cnt_dummy_10",
    title:
      "Sidang Perdana Kasus Silva Digelar Tertutup: Mengapa Kasus Anak Tidak Dibuka ke Publik?",
    instagram_url: "https://www.instagram.com/p/DhPYTkwE33m/",
    thumbnail_url: "",
    creator_name: "@jktwave",
    category_id: "cat_media",
    difficulty: "Advanced",
    context:
      "Sidang perdana kasus Silva Nur Intania Putri menarik perhatian publik luas, namun persidangan yang melibatkan empat anak berhadapan dengan hukum digelar secara tertutup sesuai ketentuan peradilan anak. Analisis keseimbangan transparansi hukum dan perlindungan privasi anak.",
    selected_comments: [
      {
        author: "nabila.hukum",
        perspective: "Sistem Peradilan",
        text: "Dalam sistem peradilan pidana anak, sidang memang wajib tertutup untuk melindungi identitas dan masa depan anak yang terlibat, namun putusan tetap diawasi secara hukum.",
      },
      {
        author: "reza.publik",
        perspective: "Keadilan Korban",
        text: "Wajar keluarga korban dan masyarakat merasa emosional serta menuntut keadilan setegas mungkin agar kasus serupa tidak terulang.",
      },
      {
        author: "chika.media",
        perspective: "Etika Media",
        text: "Media dan warganet perlu menjaga etika pemberitaan agar tetap mengawal transparansi proses hukum tanpa menyebarkan data pribadi anak di bawah umur.",
      },
    ],
    challenge_questions: [
      "Mengapa hukum mengatur sidang yang melibatkan anak di bawah umur dilakukan secara tertutup?",
      "Bagaimana publik dan media dapat mengawal keadilan bagi korban tanpa melanggar etika privasi hukum?",
    ],
    xp_reward: 140,
    sort_order: 10,
    status: "published",
  },
];

/**
 * Automatic local bootstrap seed data.
 * Ensures any fresh clone (`git clone` -> `npm install` -> `npm run dev`) immediately launches
 * with demo accounts, categories, 10 published curated posts (+ 1 draft), and AI assessment configs.
 * Runs idempotently ONLY when users/contents are empty so local edits are never overwritten.
 */
export async function seedDevelopmentData(db: AsyncDatabase) {
  const userCount = await db.prepare("SELECT COUNT(*) AS cnt FROM users").get() as {
    cnt: number;
  };

  if (userCount.cnt === 0) {
    // 1. Seed Demo Users (Regular Learner + Admin + Super Admin)
    const insertUser = await db.prepare(`
      INSERT INTO users (
        id, username, display_name, email, password_hash, avatar_url,
        role, skill_level, total_xp, current_streak, onboarding_completed,
        preferred_language, email_verified
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'id', 1)
    `);

    await insertUser.run(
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

    await insertUser.run(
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

    await insertUser.run(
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
    const insertProgress = await db.prepare(`
      INSERT OR IGNORE INTO user_progress (user_id, current_level) VALUES (?, ?)
    `);
    const insertMapXp = await db.prepare(`
      INSERT OR IGNORE INTO learning_map_progress (user_id, map_id, total_xp, completed_nodes_json)
      VALUES (?, ?, ?, '[]')
    `);

    await insertProgress.run("usr_maya_01", "Beginner");
    await insertMapXp.run("usr_maya_01", "understanding-problems", 180);
    await insertMapXp.run("usr_maya_01", "analyzing-perspectives", 170);
    await insertMapXp.run("usr_maya_01", "speaking", 190);

    await insertProgress.run("usr_admin_01", "Advanced");
    await insertMapXp.run("usr_admin_01", "understanding-problems", 1160);
    await insertMapXp.run("usr_admin_01", "analyzing-perspectives", 1120);
    await insertMapXp.run("usr_admin_01", "speaking", 1200);

    await insertProgress.run("usr_super_01", "Expert");
    await insertMapXp.run("usr_super_01", "understanding-problems", 1500);
    await insertMapXp.run("usr_super_01", "analyzing-perspectives", 1500);
    await insertMapXp.run("usr_super_01", "speaking", 1500);

    // 2. Seed Base Categories
    const insertCategory = await db.prepare(`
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
      await insertCategory.run(id, name, slug, desc);
    }
  }

  // 3. Seed 10 Published Curated Posts + 1 Draft + AI Assessment Configs when contents table is empty
  const contentCount = await db
    .prepare("SELECT COUNT(*) AS cnt FROM contents")
    .get() as { cnt: number };

  if (contentCount.cnt === 0) {
    const adminRow = await db
      .prepare(
        "SELECT id FROM users WHERE role IN ('admin', 'super_admin') ORDER BY created_at ASC LIMIT 1"
      )
      .get() as { id?: string } | undefined;
    const authorId = adminRow?.id || "usr_admin_01";

    const insertContent = await db.prepare(`
      INSERT OR IGNORE INTO contents (
        id, title, instagram_url, thumbnail_url, creator_name, category_id,
        difficulty, context, selected_comments, challenge_questions,
        xp_reward, sort_order, created_by, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertAssessmentConfig = await db.prepare(`
      INSERT OR IGNORE INTO assessment_configs (content_id, config_json, updated_by)
      VALUES (?, ?, ?)
    `);

    for (const item of INITIAL_CURATED_CONTENTS) {
      await insertContent.run(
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
      await insertAssessmentConfig.run(
        item.id,
        JSON.stringify(defaultConfig),
        authorId
      );
    }
  }
}
