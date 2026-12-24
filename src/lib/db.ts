import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import type {
  AdminStats,
  Category,
  ContentItem,
  ContentStatus,
  DailyQuestItem,
  DifficultyLevel,
  PublicUser,
  SelectedComment,
} from "./types";
import { seedDevelopmentData } from "./seed";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "scrolio.db");

declare global {
  // eslint-disable-next-line no-var
  var __scrolioDb: DatabaseSync | undefined;
}

function runMigrations(db: DatabaseSync) {
  const cols = db.prepare("PRAGMA table_info(contents)").all() as {
    name: string;
  }[];
  const colNames = new Set(cols.map((c) => c.name));

  if (!colNames.has("sort_order")) {
    db.exec("ALTER TABLE contents ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 1;");
  }

  if (!colNames.has("created_by")) {
    db.exec("ALTER TABLE contents ADD COLUMN created_by TEXT;");
    // Remove legacy auto-seeded dummy rows so feed only contains genuine admin-inputted items
    db.exec(
      "DELETE FROM contents WHERE created_by IS NULL AND id IN ('cnt_01', 'cnt_02', 'cnt_03', 'cnt_04_draft');"
    );
  }

  db.exec(
    "CREATE INDEX IF NOT EXISTS idx_contents_status_sort ON contents(status, sort_order ASC, created_at DESC);"
  );
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      avatar_url TEXT NOT NULL DEFAULT '/images/scrolio-mascot.png',
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      skill_level TEXT NOT NULL DEFAULT 'Beginner' CHECK (skill_level IN ('Beginner', 'Intermediate', 'Advanced')),
      total_xp INTEGER NOT NULL DEFAULT 0,
      current_streak INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contents (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      instagram_url TEXT NOT NULL,
      thumbnail_url TEXT NOT NULL DEFAULT '',
      creator_name TEXT NOT NULL,
      category_id TEXT NOT NULL,
      difficulty TEXT NOT NULL DEFAULT 'Beginner' CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
      context TEXT NOT NULL,
      selected_comments TEXT NOT NULL DEFAULT '[]',
      challenge_questions TEXT NOT NULL DEFAULT '[]',
      xp_reward INTEGER NOT NULL DEFAULT 100,
      sort_order INTEGER NOT NULL DEFAULT 1,
      created_by TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
    );

    CREATE INDEX IF NOT EXISTS idx_contents_category_id ON contents(category_id);

    CREATE TABLE IF NOT EXISTS user_quests (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      progress INTEGER NOT NULL DEFAULT 0,
      target INTEGER NOT NULL DEFAULT 1,
      xp_reward INTEGER NOT NULL DEFAULT 50,
      accent TEXT NOT NULL DEFAULT 'indigo',
      completed INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS revoked_sessions (
      jti TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL
    );
  `);

  runMigrations(db);
}

export function getDb(): DatabaseSync {
  if (!globalThis.__scrolioDb) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const db = new DatabaseSync(DB_PATH);
    initSchema(db);

    const shouldSeed = process.env.SCROLIO_DISABLE_DEV_SEED !== "true";
    if (shouldSeed) {
      seedDevelopmentData(db);
    }

    globalThis.__scrolioDb = db;
  }
  return globalThis.__scrolioDb;
}

function safeParseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string") return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapUserRow(row: Record<string, unknown>): PublicUser {
  return {
    id: String(row.id),
    username: String(row.username),
    display_name: String(row.display_name),
    email: String(row.email),
    avatar_url: String(row.avatar_url || "/images/scrolio-mascot.png"),
    role: row.role === "admin" ? "admin" : "user",
    skill_level: (row.skill_level as DifficultyLevel) || "Beginner",
    total_xp: Number(row.total_xp || 0),
    current_streak: Number(row.current_streak || 0),
  };
}

function mapContentRow(row: Record<string, unknown>): ContentItem {
  return {
    id: String(row.id),
    title: String(row.title),
    instagram_url: String(row.instagram_url),
    thumbnail_url: String(row.thumbnail_url || ""),
    creator_name: String(row.creator_name),
    category_id: String(row.category_id),
    category_name: String(row.category_name || "General"),
    category_slug: String(row.category_slug || "general"),
    difficulty: (row.difficulty as DifficultyLevel) || "Beginner",
    context: String(row.context),
    selected_comments: safeParseJson<SelectedComment[]>(row.selected_comments, []),
    challenge_questions: safeParseJson<string[]>(row.challenge_questions, []),
    xp_reward: Number(row.xp_reward || 100),
    sort_order: Number(row.sort_order ?? 1),
    created_by: String(row.created_by || ""),
    created_by_name: row.created_by_name ? String(row.created_by_name) : undefined,
    status: row.status === "published" ? "published" : "draft",
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

// ============================================================================
// USERS
// ============================================================================

export function getUserWithPasswordByEmail(email: string): {
  user: PublicUser;
  password_hash: string;
} | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM users WHERE lower(email) = lower(?) LIMIT 1")
    .get(email.trim()) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    user: mapUserRow(row),
    password_hash: String(row.password_hash),
  };
}

export function getUserByEmail(email: string): PublicUser | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM users WHERE lower(email) = lower(?) LIMIT 1")
    .get(email.trim()) as Record<string, unknown> | undefined;
  if (!row) return null;
  return mapUserRow(row);
}

export function getUserById(id: string): PublicUser | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM users WHERE id = ? LIMIT 1")
    .get(id) as Record<string, unknown> | undefined;
  if (!row) return null;
  return mapUserRow(row);
}

function buildDisplayNameFromEmail(email: string): string {
  const local = email.split("@")[0] || "Learner";
  const cleaned = local
    .replace(/[._-]+/g, " ")
    .trim()
    .slice(0, 60);
  if (!cleaned) return "Learner";
  return cleaned
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function buildUniqueUsername(db: DatabaseSync, email: string): string {
  const local = (email.split("@")[0] || "learner")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "")
    .replace(/^[._-]+|[._-]+$/g, "")
    .slice(0, 24);
  const base = local.length >= 2 ? local : "learner";

  const existsStmt = db.prepare(
    "SELECT 1 FROM users WHERE lower(username) = lower(?) LIMIT 1"
  );
  if (!existsStmt.get(base)) return base;

  for (let i = 0; i < 10; i++) {
    const candidate = `${base.slice(0, 19)}${crypto.randomInt(1000, 9999)}`;
    if (!existsStmt.get(candidate)) return candidate;
  }
  return `${base.slice(0, 15)}_${crypto.randomUUID().slice(0, 6)}`;
}

export function createUser(input: {
  email: string;
  password_hash: string;
  display_name?: string;
}): PublicUser {
  const db = getDb();
  const normalizedEmail = input.email.trim().toLowerCase();
  const id = `usr_${crypto.randomUUID().slice(0, 10)}`;
  const username = buildUniqueUsername(db, normalizedEmail);
  const displayName =
    input.display_name && input.display_name.trim().length > 0
      ? input.display_name.trim()
      : buildDisplayNameFromEmail(normalizedEmail);

  db.prepare(
    `INSERT INTO users (
      id, username, display_name, email, password_hash,
      avatar_url, role, skill_level, total_xp, current_streak
    ) VALUES (?, ?, ?, ?, ?, ?, 'user', 'Beginner', 0, 0)`
  ).run(
    id,
    username,
    displayName,
    normalizedEmail,
    input.password_hash,
    "/images/scrolio-mascot.png"
  );

  const created = getUserById(id);
  if (!created) {
    throw new Error("Gagal membaca akun pengguna yang baru dibuat.");
  }
  return created;
}

export function findOrCreateOAuthUser(input: {
  provider: "google";
  email: string;
  display_name?: string;
  avatar_url?: string;
}): PublicUser {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = getUserByEmail(normalizedEmail);
  if (existing) {
    return existing;
  }

  const db = getDb();
  const id = `usr_${crypto.randomUUID().slice(0, 10)}`;
  const username = buildUniqueUsername(db, normalizedEmail);
  const displayName =
    input.display_name && input.display_name.trim().length > 0
      ? input.display_name.trim().slice(0, 60)
      : buildDisplayNameFromEmail(normalizedEmail);
  const avatarUrl =
    input.avatar_url && /^https?:\/\//i.test(input.avatar_url)
      ? input.avatar_url.trim()
      : "/images/scrolio-mascot.png";
  // 3-part sentinel guarantees verifyPassword() always returns false for OAuth-only accounts
  const oauthPasswordSentinel = `!oauth:${input.provider}:disabled`;

  db.prepare(
    `INSERT INTO users (
      id, username, display_name, email, password_hash,
      avatar_url, role, skill_level, total_xp, current_streak
    ) VALUES (?, ?, ?, ?, ?, ?, 'user', 'Beginner', 0, 0)`
  ).run(
    id,
    username,
    displayName,
    normalizedEmail,
    oauthPasswordSentinel,
    avatarUrl
  );

  const created = getUserById(id);
  if (!created) {
    throw new Error("Gagal membaca akun OAuth yang baru dibuat.");
  }
  return created;
}

// ============================================================================
// SESSION REVOCATION
// ============================================================================

export function revokeSession(jti: string, expiresAt: number): void {
  if (!jti) return;
  const db = getDb();
  const now = Math.floor(Date.now() / 1000);
  db.prepare("DELETE FROM revoked_sessions WHERE expires_at < ?").run(now);
  db.prepare(
    "INSERT OR REPLACE INTO revoked_sessions (jti, expires_at) VALUES (?, ?)"
  ).run(jti, expiresAt);
}

export function isSessionRevoked(jti: string | undefined): boolean {
  if (!jti) return false;
  const db = getDb();
  const row = db
    .prepare("SELECT 1 FROM revoked_sessions WHERE jti = ? LIMIT 1")
    .get(jti);
  return Boolean(row);
}

export function getDefaultDemoUser(): PublicUser | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM users WHERE role = 'user' ORDER BY created_at ASC LIMIT 1")
    .get() as Record<string, unknown> | undefined;
  if (!row) return null;
  return mapUserRow(row);
}

export function getUserQuests(userId: string): DailyQuestItem[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM user_quests WHERE user_id = ? ORDER BY completed ASC, rowid ASC")
    .all(userId) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    progress: Number(r.progress || 0),
    target: Number(r.target || 1),
    xp_reward: Number(r.xp_reward || 50),
    accent: (r.accent as DailyQuestItem["accent"]) || "indigo",
    completed: Boolean(r.completed),
  }));
}

// ============================================================================
// CATEGORIES
// ============================================================================

export function listCategories(): Category[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM categories ORDER BY name ASC")
    .all() as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    slug: String(r.slug),
    description: String(r.description || ""),
    created_at: String(r.created_at),
  }));
}

export function createCategory(input: { name: string; description?: string }): Category {
  const db = getDb();
  const id = `cat_${crypto.randomUUID().slice(0, 8)}`;
  const slug = input.name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  db.prepare(
    "INSERT INTO categories (id, name, slug, description) VALUES (?, ?, ?, ?)"
  ).run(id, input.name.trim(), slug || id, (input.description || "").trim());

  const row = db
    .prepare("SELECT * FROM categories WHERE id = ?")
    .get(id) as Record<string, unknown>;

  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: String(row.description || ""),
    created_at: String(row.created_at),
  };
}

// ============================================================================
// CONTENTS (Admin-authored & Admin-sorted)
// ============================================================================

export interface ListContentsFilter {
  status?: ContentStatus | "all";
  category?: string;
  difficulty?: string;
  search?: string;
  limit?: number;
  offset?: number;
  adminAuthoredOnly?: boolean;
}

export function listContents(filter: ListContentsFilter = {}): {
  items: ContentItem[];
  total: number;
} {
  const db = getDb();
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filter.adminAuthoredOnly) {
    conditions.push("u.role = 'admin'");
  }

  if (filter.status && filter.status !== "all") {
    conditions.push("c.status = ?");
    params.push(filter.status);
  }

  if (filter.category && filter.category !== "all") {
    conditions.push("(cat.slug = ? OR c.category_id = ?)");
    params.push(filter.category, filter.category);
  }

  if (filter.difficulty && filter.difficulty !== "all") {
    conditions.push("c.difficulty = ?");
    params.push(filter.difficulty);
  }

  if (filter.search && filter.search.trim().length > 0) {
    const q = `%${filter.search.trim()}%`;
    conditions.push(
      "(c.title LIKE ? OR c.creator_name LIKE ? OR c.context LIKE ? OR cat.name LIKE ?)"
    );
    params.push(q, q, q, q);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const userJoin = filter.adminAuthoredOnly
    ? "INNER JOIN users u ON u.id = c.created_by"
    : "LEFT JOIN users u ON u.id = c.created_by";

  const countRow = db
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM contents c
       JOIN categories cat ON cat.id = c.category_id
       ${userJoin}
       ${whereClause}`
    )
    .get(...params) as Record<string, unknown>;

  const total = Number(countRow?.cnt || 0);

  const limit = Math.min(Math.max(filter.limit ?? 5, 1), 100);
  const offset = Math.max(filter.offset ?? 0, 0);

  const rows = db
    .prepare(
      `SELECT c.*, cat.name AS category_name, cat.slug AS category_slug, u.display_name AS created_by_name
       FROM contents c
       JOIN categories cat ON cat.id = c.category_id
       ${userJoin}
       ${whereClause}
       ORDER BY c.sort_order ASC, c.created_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset) as Record<string, unknown>[];

  return {
    items: rows.map(mapContentRow),
    total,
  };
}

export function getContentById(id: string, requirePublishedAdmin = false): ContentItem | null {
  const db = getDb();
  const joinAndWhere = requirePublishedAdmin
    ? "INNER JOIN users u ON u.id = c.created_by WHERE c.id = ? AND c.status = 'published' AND u.role = 'admin'"
    : "LEFT JOIN users u ON u.id = c.created_by WHERE c.id = ?";

  const row = db
    .prepare(
      `SELECT c.*, cat.name AS category_name, cat.slug AS category_slug, u.display_name AS created_by_name
       FROM contents c
       JOIN categories cat ON cat.id = c.category_id
       ${joinAndWhere}
       LIMIT 1`
    )
    .get(id) as Record<string, unknown> | undefined;

  if (!row) return null;
  return mapContentRow(row);
}

export function getNextSortOrder(): number {
  const db = getDb();
  const row = db
    .prepare("SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM contents")
    .get() as Record<string, unknown>;
  return Number(row?.max_order || 0) + 1;
}

export function createContent(input: {
  title: string;
  instagram_url: string;
  thumbnail_url?: string;
  creator_name: string;
  category_id: string;
  difficulty: DifficultyLevel;
  context: string;
  selected_comments?: SelectedComment[];
  challenge_questions?: string[];
  xp_reward?: number;
  sort_order?: number;
  created_by: string;
  status: ContentStatus;
}): ContentItem {
  const db = getDb();
  const id = `cnt_${crypto.randomUUID().slice(0, 10)}`;
  const now = new Date().toISOString();
  const sortOrder = input.sort_order ?? getNextSortOrder();

  db.prepare(
    `INSERT INTO contents (
      id, title, instagram_url, thumbnail_url, creator_name, category_id,
      difficulty, context, selected_comments, challenge_questions, xp_reward,
      sort_order, created_by, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.title.trim(),
    input.instagram_url.trim(),
    (input.thumbnail_url || "").trim(),
    input.creator_name.trim(),
    input.category_id,
    input.difficulty,
    input.context.trim(),
    JSON.stringify(input.selected_comments || []),
    JSON.stringify(input.challenge_questions || []),
    input.xp_reward ?? 100,
    sortOrder,
    input.created_by,
    input.status,
    now,
    now
  );

  const created = getContentById(id, false);
  if (!created) {
    throw new Error("Gagal membaca konten yang baru dibuat.");
  }
  return created;
}

export function updateContent(
  id: string,
  patch: Partial<{
    title: string;
    instagram_url: string;
    thumbnail_url: string;
    creator_name: string;
    category_id: string;
    difficulty: DifficultyLevel;
    context: string;
    selected_comments: SelectedComment[];
    challenge_questions: string[];
    xp_reward: number;
    sort_order: number;
    status: ContentStatus;
  }>
): ContentItem | null {
  const existing = getContentById(id, false);
  if (!existing) return null;

  const db = getDb();
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE contents SET
      title = ?,
      instagram_url = ?,
      thumbnail_url = ?,
      creator_name = ?,
      category_id = ?,
      difficulty = ?,
      context = ?,
      selected_comments = ?,
      challenge_questions = ?,
      xp_reward = ?,
      sort_order = ?,
      status = ?,
      updated_at = ?
    WHERE id = ?`
  ).run(
    patch.title !== undefined ? patch.title.trim() : existing.title,
    patch.instagram_url !== undefined ? patch.instagram_url.trim() : existing.instagram_url,
    patch.thumbnail_url !== undefined ? patch.thumbnail_url.trim() : existing.thumbnail_url,
    patch.creator_name !== undefined ? patch.creator_name.trim() : existing.creator_name,
    patch.category_id !== undefined ? patch.category_id : existing.category_id,
    patch.difficulty !== undefined ? patch.difficulty : existing.difficulty,
    patch.context !== undefined ? patch.context.trim() : existing.context,
    JSON.stringify(
      patch.selected_comments !== undefined
        ? patch.selected_comments
        : existing.selected_comments
    ),
    JSON.stringify(
      patch.challenge_questions !== undefined
        ? patch.challenge_questions
        : existing.challenge_questions
    ),
    patch.xp_reward !== undefined ? patch.xp_reward : existing.xp_reward,
    patch.sort_order !== undefined ? patch.sort_order : existing.sort_order,
    patch.status !== undefined ? patch.status : existing.status,
    now,
    id
  );

  return getContentById(id, false);
}

export function reorderContents(orderedIds: string[]): void {
  const db = getDb();
  const now = new Date().toISOString();
  const stmt = db.prepare(
    "UPDATE contents SET sort_order = ?, updated_at = ? WHERE id = ?"
  );

  db.exec("BEGIN");
  try {
    orderedIds.forEach((id, index) => {
      stmt.run(index + 1, now, id);
    });
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function deleteContent(id: string): boolean {
  const db = getDb();
  const res = db.prepare("DELETE FROM contents WHERE id = ?").run(id);
  return Number(res.changes || 0) > 0;
}

export function getAdminStats(): AdminStats {
  const db = getDb();
  const contentStats = db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published,
        SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS draft
       FROM contents`
    )
    .get() as Record<string, unknown>;

  const catStats = db
    .prepare("SELECT COUNT(*) AS total FROM categories")
    .get() as Record<string, unknown>;

  return {
    totalContent: Number(contentStats?.total || 0),
    publishedContent: Number(contentStats?.published || 0),
    draftContent: Number(contentStats?.draft || 0),
    totalCategories: Number(catStats?.total || 0),
  };
}
