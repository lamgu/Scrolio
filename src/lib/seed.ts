import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

function hashDevPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

/**
 * Isolated development seed data.
 * Seeds ONLY base accounts, categories, and quests — NEVER dummy feed posts.
 * Discover Feed displays exclusively content curated, inputted, and sorted by Admin.
 */
export function seedDevelopmentData(db: DatabaseSync) {
  const userCount = db.prepare("SELECT COUNT(*) AS cnt FROM users").get() as {
    cnt: number;
  };
  if (userCount.cnt > 0) return;

  // 1. Seed Users (1 Regular Learner + 1 Admin)
  const insertUser = db.prepare(`
    INSERT INTO users (id, username, display_name, email, password_hash, avatar_url, role, skill_level, total_xp, current_streak, onboarding_completed)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  insertUser.run(
    "usr_maya_01",
    "maya.lin",
    "Maya Lin",
    "maya@scrolio.app",
    hashDevPassword("scrolio123"),
    "/images/Jupi.svg",
    "user",
    "Intermediate",
    1420,
    5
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
    3200,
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
    5000,
    30
  );

  // 2. Seed Daily Quests for demo learner
  const insertQuest = db.prepare(`
    INSERT INTO user_quests (id, user_id, title, progress, target, xp_reward, accent, completed)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertQuest.run("qst_01", "usr_maya_01", "Analisis 2 postingan Discover", 1, 2, 50, "indigo", 0);
  insertQuest.run("qst_02", "usr_maya_01", "Rekam perspektif 60 detik", 1, 1, 75, "mint", 1);
  insertQuest.run("qst_03", "usr_maya_01", "Tambahkan 3 catatan bukti", 2, 3, 40, "yellow", 0);

  // 3. Seed Base Categories (ready for Admin content curation)
  const insertCategory = db.prepare(`
    INSERT INTO categories (id, name, slug, description)
    VALUES (?, ?, ?, ?)
  `);

  const categories = [
    ["cat_media", "Media Literacy", "media-literacy", "Mengevaluasi kebenaran informasi, bias media, dan visual manipulatif."],
    ["cat_tech", "Technology & AI", "technology-ai", "Dampak algoritma, kecerdasan buatan, dan privasi digital di masyarakat."],
    ["cat_env", "Environment", "environment", "Isu keberlanjutan, perubahan iklim, dan kebiasaan konsumsi harian."],
    ["cat_social", "Social Issues", "social-issues", "Fenomena sosial, pendidikan, dan kebijakan publik di sekitar kita."],
    ["cat_culture", "Digital Culture", "digital-culture", "Tren media sosial, ekonomi kreator, dan perilaku konsumsi konten."],
  ];

  for (const [id, name, slug, desc] of categories) {
    insertCategory.run(id, name, slug, desc);
  }
}
