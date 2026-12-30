import fs from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim();

let tursoClient = null;
let localDb = null;

if (tursoUrl) {
  tursoClient = createClient({
    url: tursoUrl,
    authToken: tursoToken || undefined,
  });
} else {
  const { DatabaseSync } = await import("node:sqlite");
  localDb = new DatabaseSync(path.join(process.cwd(), "data", "scrolio.db"));
}

const adminRow = tursoClient
  ? (
      await tursoClient.execute(
        "SELECT id FROM users WHERE role IN ('admin', 'super_admin') ORDER BY created_at ASC LIMIT 1"
      )
    ).rows[0]
  : localDb
      .prepare(
        "SELECT id FROM users WHERE role IN ('admin', 'super_admin') ORDER BY created_at ASC LIMIT 1"
      )
      .get();

if (!adminRow) {
  console.error(
    "Admin user not found. Start the app once so base users are seeded."
  );
  process.exit(1);
}

const adminId = String(adminRow.id);

// URL konten Instagram terverifikasi (urutan sama dengan DUMMY_POSTS)
const VERIFIED_URLS = [
  "https://www.instagram.com/reel/Degq_c6psNp/",
  "https://www.instagram.com/reel/DbdRXCtoJPM/",
  "https://www.instagram.com/p/Df1j8z8yKdZ/",
  "https://www.instagram.com/reel/DfYh6GhSstO/",
  "https://www.instagram.com/p/DhiSbBZHXky/",
  "https://www.instagram.com/p/DhcB2LoHfFz/",
  "https://www.instagram.com/reel/DWP_kxZCV87/",
  "https://www.instagram.com/reel/DhHrjdzpZJu/",
  "https://www.instagram.com/reel/DXoMT1rEWTO/",
  "https://www.instagram.com/p/DhPYTkwE33m/",
];

const DUMMY_POSTS = [
  {
    id: "cnt_dummy_01",
    title:
      'Diminta Buka 24 Jam, Petugas SPBU Protes ke Gubernur Bali: "Saya Bukan Robot!"',
    instagram_url: VERIFIED_URLS[0],
    creator_name: "@persepsi.id__",
    category_id: "cat_social",
    difficulty: "Beginner",
    xp_reward: 100,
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
  },
  {
    id: "cnt_dummy_02",
    title:
      "Truk Pengangkut Ribuan Anak Ayam Terguling, Warga Kompak Turun Menyelamatkan",
    instagram_url: VERIFIED_URLS[1],
    creator_name: "@info.berita62",
    category_id: "cat_env",
    difficulty: "Beginner",
    xp_reward: 100,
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
  },
  {
    id: "cnt_dummy_03",
    title:
      "Penjual Sayur Ditipu Uang Mainan Rp50 Ribu Saat Hendak Membeli Obat",
    instagram_url: VERIFIED_URLS[2],
    creator_name: "@cretivox",
    category_id: "cat_social",
    difficulty: "Beginner",
    xp_reward: 100,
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
  },
  {
    id: "cnt_dummy_04",
    title:
      "Motor Listrik Terbakar di Parkiran: Seberapa Siap Standar Keamanan Baterai EV?",
    instagram_url: VERIFIED_URLS[3],
    creator_name: "@poskotanetwork",
    category_id: "cat_tech",
    difficulty: "Intermediate",
    xp_reward: 120,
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
  },
  {
    id: "cnt_dummy_05",
    title:
      "Viral Kuliner Jalanan Pakai Kursi Plastik Jadi Saringan: Hiburan atau Isu Keamanan Pangan?",
    instagram_url: VERIFIED_URLS[4],
    creator_name: "@nastopic",
    category_id: "cat_culture",
    difficulty: "Intermediate",
    xp_reward: 110,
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
  },
  {
    id: "cnt_dummy_06",
    title:
      "Imam Masjid di AS Viral Bawa Senjata Saat Dakwah: Perlindungan Diri atau Risiko Baru?",
    instagram_url: VERIFIED_URLS[5],
    creator_name: "@nastopic",
    category_id: "cat_media",
    difficulty: "Advanced",
    xp_reward: 140,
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
  },
  {
    id: "cnt_dummy_07",
    title:
      'Dikira Berjualan Sendiri, Anak Penjual Tisu Ternyata Diawasi "Atasan" dari Jauh',
    instagram_url: VERIFIED_URLS[6],
    creator_name: "@sorotkejadian",
    category_id: "cat_social",
    difficulty: "Advanced",
    xp_reward: 150,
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
  },
  {
    id: "cnt_dummy_08",
    title:
      "CCTV Pagar Rumah Tetangga Dijebol Tanpa Izin Demi Acara Hajatan di Indramayu",
    instagram_url: VERIFIED_URLS[7],
    creator_name: "@infonetizone",
    category_id: "cat_social",
    difficulty: "Intermediate",
    xp_reward: 120,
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
  },
  {
    id: "cnt_dummy_09",
    title:
      "CCTV Viral SPBU: Pemilik Mobil Mewah Lempar Uang ke Tanah di Depan Petugas",
    instagram_url: VERIFIED_URLS[8],
    creator_name: "@azis_docs",
    category_id: "cat_culture",
    difficulty: "Intermediate",
    xp_reward: 130,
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
  },
  {
    id: "cnt_dummy_10",
    title:
      "Sidang Perdana Kasus Silva Digelar Tertutup: Mengapa Kasus Anak Tidak Dibuka ke Publik?",
    instagram_url: VERIFIED_URLS[9],
    creator_name: "@jktwave",
    category_id: "cat_media",
    difficulty: "Advanced",
    xp_reward: 140,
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
  },
];

function buildAssessmentConfig(post) {
  const ctxSummary = post.context.trim();
  const perspectiveNames = post.selected_comments
    .map((c) => `${c.perspective}: ${c.text}`)
    .join(" | ");

  return {
    questions: [
      {
        id: "s1_q1",
        stage: 1,
        competency: "understanding-problems",
        question: "Apa masalah utama pada postingan tersebut?",
        instructions:
          "Jelaskan inti permasalahan secara jelas dan objektif sesuai isi konten.",
        placeholder: "The main issue in this content is...",
        expectedAnswer: `Inti permasalahan dari konten "${post.title}": ${ctxSummary}`,
        keyPoints: [
          "Menyebutkan inti isu utama secara jelas sesuai konten",
          "Membedakan fakta pokok dari detail sekunder",
        ],
        alternativeAnswers: [
          "Jawaban dengan susunan kalimat berbeda tetap diterima selama makna inti permasalahannya tepat.",
        ],
      },
      {
        id: "s1_q2",
        stage: 1,
        competency: "understanding-problems",
        question:
          "Mengapa masalah pada postingan tersebut terjadi dan siapa yang terdampak?",
        instructions:
          "Sebutkan penyebab utama, pihak terdampak, dan relevansinya.",
        placeholder: "I think this problem happens because...",
        expectedAnswer:
          "Menjelaskan faktor penyebab masalah, mengidentifikasi pihak yang terdampak, serta dampak yang ditimbulkan.",
        keyPoints: [
          "Menjelaskan penyebab logis terjadinya masalah",
          "Mengidentifikasi pihak yang terdampak",
          "Menyebutkan dampak atau alasan mengapa isu ini penting",
        ],
        alternativeAnswers: [
          "Analisis penyebab struktural maupun perilaku individu sama-sama diterima bila relevan dengan konten.",
        ],
      },
      {
        id: "s2_q1",
        stage: 2,
        competency: "analyzing-perspectives",
        question:
          "Bagaimana sudut pandang lain menanggapi postingan tersebut?",
        instructions:
          "Pertimbangkan minimal dua sudut pandang berbeda secara objektif.",
        placeholder: "From another perspective...",
        expectedAnswer: `Memetakan lebih dari satu sudut pandang secara adil. Referensi perspektif: ${perspectiveNames}`,
        keyPoints: [
          "Menampilkan sudut pandang berbeda dari satu sisi saja",
          "Menjelaskan alasan atau kepentingan di balik perspektif tersebut",
        ],
        alternativeAnswers: [
          "Perspektif yang diambil dari komentar pilihan maupun sudut pandang sosial relevan dapat diterima.",
        ],
      },
      {
        id: "s2_q2",
        stage: 2,
        competency: "analyzing-perspectives",
        question:
          "Bagaimana pendapatmu sendiri terhadap postingan tersebut dan apa alasannya?",
        instructions:
          "Sampaikan kesimpulan pribadimu disertai alasan atau bukti pendukung.",
        placeholder: "In my opinion...",
        expectedAnswer:
          "Menyampaikan posisi atau kesimpulan pribadi yang logis dengan bukti/pertimbangan yang mendukung.",
        keyPoints: [
          "Sikap atau kesimpulan pribadi jelas",
          "Didukung alasan logis atau evaluasi bukti/informasi",
        ],
        alternativeAnswers: [
          "Pendapat pribadi yang berbeda tetap dinilai tinggi selama argumentasinya logis dan berbasis pertimbangan kritis.",
        ],
      },
      {
        id: "s3_speaking",
        stage: 3,
        competency: "speaking",
        question:
          "Sampaikan pemahamanmu, perspektif yang dipertimbangkan, serta kesimpulanmu secara lisan.",
        instructions:
          "Susun secara runtut: masalah utama → berbagai sudut pandang → pendapat & kesimpulanmu.",
        placeholder: "",
        expectedAnswer:
          "Presentasi lisan terstruktur, jelas, lancar, dan konsisten secara makna dengan jawaban Stage 1 dan Stage 2.",
        keyPoints: [
          "Pembukaan & alur penyampaian terstruktur",
          "Konsisten secara makna dengan analisis tertulis Stage 1 & 2",
          "Penutup atau kesimpulan disampaikan secara jelas",
        ],
        alternativeAnswers: [
          "Tidak harus membacakan jawaban tertulis kata per kata; konsistensi makna yang diutamakan.",
        ],
      },
    ],
    rubrics: {
      "understanding-problems": [
        {
          id: "up_problem_id",
          name: "Ketepatan identifikasi masalah",
          criteria:
            "Ketepatan mengidentifikasi inti persoalan utama pada konten.",
          weight: 30,
        },
        {
          id: "up_cause",
          name: "Pemahaman penyebab",
          criteria:
            "Kemampuan menjelaskan faktor atau akar penyebab munculnya masalah.",
          weight: 30,
        },
        {
          id: "up_impact",
          name: "Identifikasi pihak terdampak dan dampak",
          criteria:
            "Kejelasan menyebutkan siapa yang terdampak dan konsekuensinya.",
          weight: 20,
        },
        {
          id: "up_relevance",
          name: "Relevansi pemahaman",
          criteria:
            "Keterkaitan dan kedalaman pemahaman terhadap konteks isu.",
          weight: 20,
        },
      ],
      "analyzing-perspectives": [
        {
          id: "ap_diversity",
          name: "Keragaman perspektif",
          criteria:
            "Kemampuan melihat isu dari lebih dari satu sudut pandang secara adil.",
          weight: 25,
        },
        {
          id: "ap_argument",
          name: "Kualitas argumen",
          criteria:
            "Kekuatan logika, alasan, dan koherensi argumen yang dibangun.",
          weight: 25,
        },
        {
          id: "ap_evidence",
          name: "Evaluasi bukti/informasi",
          criteria:
            "Kemampuan mengevaluasi fakta, data, atau informasi dari konten.",
          weight: 25,
        },
        {
          id: "ap_conclusion",
          name: "Kesimpulan",
          criteria:
            "Kejelasan dan ketegasan kesimpulan pribadi berdasarkan analisis.",
          weight: 25,
        },
      ],
      speaking: [
        {
          id: "sp_structure",
          name: "Struktur penyampaian",
          criteria:
            "Keteraturan alur pembukaan, isi analisis, hingga penutup.",
          weight: 25,
        },
        {
          id: "sp_fluency",
          name: "Kejelasan dan kelancaran",
          criteria:
            "Kejelasan gagasan, pilihan kata, dan kelancaran penyampaian.",
          weight: 25,
        },
        {
          id: "sp_consistency",
          name: "Konsistensi dengan jawaban tertulis",
          criteria:
            "Kesesuaian makna presentasi lisan dengan analisis Stage 1 dan Stage 2.",
          weight: 25,
        },
        {
          id: "sp_delivery",
          name: "Artikulasi/penyampaian",
          criteria:
            "Kejelasan artikulasi, ketegasan pesan, dan keterbacaan transkrip lisan.",
          weight: 25,
        },
      ],
    },
  };
}

const INSERT_CONTENT_SQL = `
  INSERT INTO contents (
    id, title, instagram_url, thumbnail_url, creator_name, category_id,
    difficulty, context, selected_comments, challenge_questions, xp_reward,
    sort_order, created_by, status, created_at, updated_at
  ) VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?)
`;

const INSERT_ASSESSMENT_SQL = `
  INSERT INTO assessment_configs (content_id, config_json, updated_by, updated_at)
  VALUES (?, ?, ?, ?)
`;

const now = Date.now();

if (tursoClient) {
  const statements = [
    { sql: "DELETE FROM assessment_configs", args: [] },
    { sql: "DELETE FROM contents", args: [] },
    {
      sql: "DELETE FROM challenge_sessions WHERE session_status = 'active'",
      args: [],
    },
  ];

  DUMMY_POSTS.forEach((p, idx) => {
    const createdAt = new Date(now - (idx + 1) * 3600 * 1000).toISOString();
    statements.push({
      sql: INSERT_CONTENT_SQL,
      args: [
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
        idx + 1,
        adminId,
        createdAt,
        createdAt,
      ],
    });
    const cfg = buildAssessmentConfig(p);
    statements.push({
      sql: INSERT_ASSESSMENT_SQL,
      args: [p.id, JSON.stringify(cfg), adminId, createdAt],
    });
  });

  await tursoClient.batch(statements, "write");
  console.log(
    `[Turso] Replaced all previous contents and seeded ${DUMMY_POSTS.length} new curated posts + AI assessment configs successfully.`
  );
} else {
  const insertContent = localDb.prepare(INSERT_CONTENT_SQL);
  const insertAssessmentConfig = localDb.prepare(INSERT_ASSESSMENT_SQL);

  localDb.exec("BEGIN");
  try {
    localDb.exec("DELETE FROM assessment_configs");
    localDb.exec("DELETE FROM contents");
    localDb.exec("DELETE FROM challenge_sessions WHERE session_status = 'active'");

    DUMMY_POSTS.forEach((p, idx) => {
      const createdAt = new Date(now - (idx + 1) * 3600 * 1000).toISOString();
      insertContent.run(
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
        idx + 1,
        adminId,
        createdAt,
        createdAt
      );

      const cfg = buildAssessmentConfig(p);
      insertAssessmentConfig.run(p.id, JSON.stringify(cfg), adminId, createdAt);
    });

    localDb.exec("COMMIT");
    console.log(
      `[Local SQLite] Replaced all previous contents and seeded ${DUMMY_POSTS.length} new curated posts + AI assessment configs successfully.`
    );
  } catch (err) {
    localDb.exec("ROLLBACK");
    console.error(err);
    process.exit(1);
  }
}
