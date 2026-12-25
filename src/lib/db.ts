import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import type {
  AdminStats,
  Category,
  ChallengeHistoryRecord,
  ChallengeSessionRecord,
  CompetencyAssessmentResult,
  ContentItem,
  ContentStatus,
  CriterionEvaluationItem,
  DailyQuestItem,
  DifficultyLevel,
  DiscoverySource,
  MainUserLevel,
  PublicUser,
  SelectedComment,
  XpTransactionRecord,
} from "./types";
import { seedDevelopmentData } from "./seed";
import { normalizeUserRole } from "./rbac";
import {
  LEARNING_MAP_IDS,
  LEARNING_MAPS,
  evaluateLevelProgression,
  resolveLearningMapNodes,
  type LearningMapId,
  type LevelEvaluationSummary,
  type ResolvedLearningNode,
} from "./progression";
import {
  challengeEvaluationService,
  type ChallengeSubmissionInput,
} from "./challenge-evaluator";
import {
  buildDefaultAssessmentConfig,
  type ContentAssessmentConfig,
} from "./assessment-config";
import {
  DEFAULT_ENERGY_CONFIG,
  calculateEnergyRecovery,
  type EnergySystemConfig,
  type EnergyTransactionRecord,
  type EnergyTransactionType,
  type UserEnergyState,
} from "./energy";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "scrolio.db");
const SCHEMA_VERSION = 6;

declare global {
  // eslint-disable-next-line no-var
  var __scrolioDb: DatabaseSync | undefined;
  // eslint-disable-next-line no-var
  var __scrolioSchemaVersion: number | undefined;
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

  const userCols = db.prepare("PRAGMA table_info(users)").all() as {
    name: string;
  }[];
  const userColNames = new Set(userCols.map((c) => c.name));
  if (!userColNames.has("onboarding_completed")) {
    db.exec(
      "ALTER TABLE users ADD COLUMN onboarding_completed INTEGER NOT NULL DEFAULT 0;"
    );
    db.exec(
      "UPDATE users SET onboarding_completed = 1 WHERE id IN ('usr_maya_01', 'usr_admin_01', 'usr_super_01');"
    );
  }

  if (!userColNames.has("discovery_source")) {
    db.exec("ALTER TABLE users ADD COLUMN discovery_source TEXT;");
  }

  // Upgrade users.role CHECK constraint to include 'super_admin' if needed
  const usersTableDef = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'")
    .get() as { sql?: string } | undefined;
  if (usersTableDef?.sql && !usersTableDef.sql.includes("'super_admin'")) {
    db.exec("PRAGMA foreign_keys = OFF;");
    db.exec("BEGIN;");
    try {
      db.exec(`
        CREATE TABLE users_new (
          id TEXT PRIMARY KEY,
          username TEXT NOT NULL UNIQUE,
          display_name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          avatar_url TEXT NOT NULL DEFAULT '/images/scrolio-mascot.png',
          role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin', 'super_admin')),
          skill_level TEXT NOT NULL DEFAULT 'Beginner' CHECK (skill_level IN ('Beginner', 'Intermediate', 'Advanced')),
          total_xp INTEGER NOT NULL DEFAULT 0,
          current_streak INTEGER NOT NULL DEFAULT 0,
          onboarding_completed INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        INSERT INTO users_new (
          id, username, display_name, email, password_hash, avatar_url,
          role, skill_level, total_xp, current_streak, onboarding_completed, created_at
        )
        SELECT
          id, username, display_name, email, password_hash, avatar_url,
          role, skill_level, total_xp, current_streak, onboarding_completed, created_at
        FROM users;
        DROP TABLE users;
        ALTER TABLE users_new RENAME TO users;
      `);
      db.exec("COMMIT;");
    } catch (err) {
      db.exec("ROLLBACK;");
      throw err;
    } finally {
      db.exec("PRAGMA foreign_keys = ON;");
    }
  }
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
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin', 'super_admin')),
      skill_level TEXT NOT NULL DEFAULT 'Beginner' CHECK (skill_level IN ('Beginner', 'Intermediate', 'Advanced')),
      total_xp INTEGER NOT NULL DEFAULT 0,
      current_streak INTEGER NOT NULL DEFAULT 0,
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      discovery_source TEXT,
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

    CREATE TABLE IF NOT EXISTS user_progress (
      user_id TEXT PRIMARY KEY,
      current_level TEXT NOT NULL DEFAULT 'Beginner' CHECK (current_level IN ('Beginner', 'Developing', 'Intermediate', 'Advanced', 'Expert')),
      xp_understanding INTEGER NOT NULL DEFAULT 0,
      xp_analyzing INTEGER NOT NULL DEFAULT 0,
      xp_speaking INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS challenge_history (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      challenge_id TEXT NOT NULL,
      node_scope TEXT NOT NULL DEFAULT 'discover',
      attempt_token TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'completed',
      selected_level TEXT NOT NULL DEFAULT 'Beginner',
      stage1_duration_sec INTEGER NOT NULL DEFAULT 0,
      stage2_duration_sec INTEGER NOT NULL DEFAULT 0,
      stage3_duration_sec INTEGER NOT NULL DEFAULT 0,
      score_understanding INTEGER NOT NULL DEFAULT 0,
      score_analyzing INTEGER NOT NULL DEFAULT 0,
      score_speaking INTEGER NOT NULL DEFAULT 0,
      xp_understanding INTEGER NOT NULL DEFAULT 0,
      xp_analyzing INTEGER NOT NULL DEFAULT 0,
      xp_speaking INTEGER NOT NULL DEFAULT 0,
      evaluation_source TEXT NOT NULL DEFAULT 'provisional_completion',
      leveled_up INTEGER NOT NULL DEFAULT 0,
      level_before TEXT NOT NULL DEFAULT 'Beginner',
      level_after TEXT NOT NULL DEFAULT 'Beginner',
      completed_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE (user_id, challenge_id, node_scope)
    );

    CREATE INDEX IF NOT EXISTS idx_challenge_history_user_date
      ON challenge_history(user_id, completed_at DESC);

    CREATE TABLE IF NOT EXISTS learning_map_progress (
      user_id TEXT NOT NULL,
      map_id TEXT NOT NULL CHECK (map_id IN ('understanding-problems', 'analyzing-perspectives', 'speaking')),
      total_xp INTEGER NOT NULL DEFAULT 0,
      completed_node_ids TEXT NOT NULL DEFAULT '[]',
      current_node_id TEXT NOT NULL DEFAULT '',
      completion_percentage INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, map_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS xp_transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      challenge_history_id TEXT NOT NULL,
      challenge_id TEXT NOT NULL,
      map_id TEXT NOT NULL CHECK (map_id IN ('understanding-problems', 'analyzing-perspectives', 'speaking')),
      xp_earned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (challenge_history_id) REFERENCES challenge_history(id) ON DELETE CASCADE,
      UNIQUE (user_id, challenge_history_id, map_id)
    );

    CREATE INDEX IF NOT EXISTS idx_xp_transactions_user_map
      ON xp_transactions(user_id, map_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_energy (
      user_id TEXT PRIMARY KEY,
      current_energy INTEGER NOT NULL DEFAULT 5,
      max_energy INTEGER NOT NULL DEFAULT 5,
      last_recovery_at TEXT NOT NULL,
      next_recovery_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS energy_transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      challenge_session_id TEXT,
      transaction_type TEXT NOT NULL CHECK (transaction_type IN ('challenge_consumption', 'recovery', 'refund', 'admin_adjustment')),
      energy_amount INTEGER NOT NULL,
      reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_energy_tx_user_date
      ON energy_transactions(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS challenge_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      challenge_id TEXT NOT NULL,
      node_scope TEXT NOT NULL DEFAULT 'discover',
      selected_level TEXT NOT NULL DEFAULT 'Beginner',
      session_status TEXT NOT NULL DEFAULT 'active' CHECK (session_status IN ('active', 'completed', 'abandoned', 'failed_refunded')),
      evaluation_status TEXT NOT NULL DEFAULT 'pending' CHECK (evaluation_status IN ('pending', 'processing', 'completed', 'failed')),
      evaluation_idempotency_key TEXT UNIQUE,
      energy_transaction_id TEXT,
      stage_progress INTEGER NOT NULL DEFAULT 1,
      stage1_duration_sec INTEGER NOT NULL DEFAULT 0,
      stage2_duration_sec INTEGER NOT NULL DEFAULT 0,
      stage3_duration_sec INTEGER NOT NULL DEFAULT 0,
      answers_json TEXT NOT NULL DEFAULT '{}',
      transcript TEXT NOT NULL DEFAULT '',
      audio_duration_sec INTEGER NOT NULL DEFAULT 0,
      audio_meta_json TEXT NOT NULL DEFAULT '{}',
      evaluation_error TEXT,
      token_usage_json TEXT NOT NULL DEFAULT '{}',
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_challenge_sessions_active
      ON challenge_sessions(user_id, challenge_id, node_scope, session_status);

    CREATE TABLE IF NOT EXISTS assessment_configs (
      content_id TEXT PRIMARY KEY,
      config_json TEXT NOT NULL,
      updated_by TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (content_id) REFERENCES contents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS assessment_results (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      challenge_id TEXT NOT NULL,
      competency TEXT NOT NULL CHECK (competency IN ('understanding-problems', 'analyzing-perspectives', 'speaking')),
      component_scores_json TEXT NOT NULL DEFAULT '[]',
      final_score INTEGER NOT NULL DEFAULT 0,
      feedback TEXT NOT NULL DEFAULT '',
      evaluation_status TEXT NOT NULL DEFAULT 'completed',
      evaluation_source TEXT NOT NULL DEFAULT 'ai_assessment',
      model_used TEXT NOT NULL DEFAULT '',
      articulation_evaluated INTEGER NOT NULL DEFAULT 0,
      prompt_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES challenge_sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE (session_id, competency)
    );

    CREATE INDEX IF NOT EXISTS idx_assessment_results_session
      ON assessment_results(session_id);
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
    globalThis.__scrolioSchemaVersion = SCHEMA_VERSION;
  } else if (globalThis.__scrolioSchemaVersion !== SCHEMA_VERSION) {
    initSchema(globalThis.__scrolioDb);
    globalThis.__scrolioSchemaVersion = SCHEMA_VERSION;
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
  const progressLevel = row.progress_level ? String(row.progress_level) : null;
  const xpSum =
    row.xp_understanding !== null && row.xp_understanding !== undefined
      ? Number(row.xp_understanding || 0) +
        Number(row.xp_analyzing || 0) +
        Number(row.xp_speaking || 0)
      : Number(row.total_xp || 0);

  return {
    id: String(row.id),
    username: String(row.username),
    display_name: String(row.display_name),
    email: String(row.email),
    avatar_url: String(row.avatar_url || "/images/Jupi.svg"),
    role: normalizeUserRole(row.role),
    skill_level: (progressLevel || String(row.skill_level || "Beginner")) as MainUserLevel,
    total_xp: xpSum,
    current_streak: Number(row.current_streak || 0),
    onboarding_completed: Boolean(row.onboarding_completed),
    discovery_source: row.discovery_source
      ? (String(row.discovery_source) as DiscoverySource)
      : null,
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
  const baseRow = db
    .prepare("SELECT id FROM users WHERE lower(email) = lower(?) LIMIT 1")
    .get(email.trim()) as { id: string } | undefined;
  if (!baseRow) return null;
  ensureUserProgress(db, baseRow.id);

  const row = db
    .prepare(
      `SELECT u.*, up.current_level AS progress_level,
              up.xp_understanding, up.xp_analyzing, up.xp_speaking
       FROM users u
       LEFT JOIN user_progress up ON up.user_id = u.id
       WHERE u.id = ? LIMIT 1`
    )
    .get(baseRow.id) as Record<string, unknown> | undefined;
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
  const exists = db
    .prepare("SELECT id FROM users WHERE id = ? LIMIT 1")
    .get(id) as { id: string } | undefined;
  if (!exists) return null;
  ensureUserProgress(db, id);

  const row = db
    .prepare(
      `SELECT u.*, up.current_level AS progress_level,
              up.xp_understanding, up.xp_analyzing, up.xp_speaking
       FROM users u
       LEFT JOIN user_progress up ON up.user_id = u.id
       WHERE u.id = ? LIMIT 1`
    )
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

function mapMainLevelToUserColumn(level: MainUserLevel): DifficultyLevel {
  if (level === "Intermediate") return "Intermediate";
  if (level === "Advanced" || level === "Expert") return "Advanced";
  return "Beginner";
}

export class UsernameTakenError extends Error {
  constructor() {
    super("Username sudah digunakan oleh akun lain.");
    this.name = "UsernameTakenError";
  }
}

export function updateUserProfile(
  userId: string,
  patch: {
    display_name?: string;
    username?: string;
    avatar_url?: string;
    skill_level?: MainUserLevel;
    onboarding_completed?: boolean;
    discovery_source?: DiscoverySource;
  }
): PublicUser | null {
  const db = getDb();
  const existing = getUserById(userId);
  if (!existing) return null;

  if (patch.username !== undefined) {
    const normalizedUsername = patch.username.trim().toLowerCase();
    const conflict = db
      .prepare(
        "SELECT 1 FROM users WHERE lower(username) = lower(?) AND id != ? LIMIT 1"
      )
      .get(normalizedUsername, userId);
    if (conflict) {
      throw new UsernameTakenError();
    }
  }

  const nextDisplayName =
    patch.display_name !== undefined
      ? patch.display_name.trim()
      : existing.display_name;
  const nextUsername =
    patch.username !== undefined
      ? patch.username.trim().toLowerCase()
      : existing.username;
  const nextAvatarUrl =
    patch.avatar_url !== undefined ? patch.avatar_url.trim() : existing.avatar_url;
  const nextSkillColumn =
    patch.skill_level !== undefined
      ? mapMainLevelToUserColumn(patch.skill_level)
      : mapMainLevelToUserColumn(existing.skill_level);
  const nextOnboarding =
    patch.onboarding_completed !== undefined
      ? patch.onboarding_completed
        ? 1
        : 0
      : existing.onboarding_completed
      ? 1
      : 0;
  const nextDiscoverySource =
    patch.discovery_source !== undefined
      ? patch.discovery_source
      : existing.discovery_source ?? null;

  db.prepare(
    `UPDATE users
     SET display_name = ?,
         username = ?,
         avatar_url = ?,
         skill_level = ?,
         onboarding_completed = ?,
         discovery_source = ?
     WHERE id = ?`
  ).run(
    nextDisplayName,
    nextUsername,
    nextAvatarUrl,
    nextSkillColumn,
    nextOnboarding,
    nextDiscoverySource,
    userId
  );

  if (patch.skill_level !== undefined) {
    ensureUserProgress(db, userId);
    db.prepare(
      `UPDATE user_progress
       SET current_level = ?, updated_at = ?
       WHERE user_id = ?`
    ).run(patch.skill_level, new Date().toISOString(), userId);
  }

  return getUserById(userId);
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
  const first = db
    .prepare("SELECT id FROM users WHERE role = 'user' ORDER BY created_at ASC LIMIT 1")
    .get() as { id: string } | undefined;
  if (!first) return null;
  return getUserById(first.id);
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
    conditions.push("u.role IN ('admin', 'super_admin')");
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
    ? "INNER JOIN users u ON u.id = c.created_by WHERE c.id = ? AND c.status = 'published' AND u.role IN ('admin', 'super_admin')"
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

// ============================================================================
// XP PROGRESSION, LEARNING MAPS & CHALLENGE COMPLETION (Parts A, B, C, D, E, H)
// ============================================================================

export interface LearningMapProgressSnapshot {
  mapId: LearningMapId;
  totalXp: number;
  completedNodeIds: string[];
  currentNodeId: string;
  completedCount: number;
  totalCount: number;
  pathCompletionPercent: number;
  xpProgressPercent: number;
  nextLevelTargetXp: number;
  nodes: ResolvedLearningNode[];
}

export interface UserProgressSnapshot {
  userId: string;
  currentLevel: MainUserLevel;
  totalXp: number;
  xpByMap: Record<LearningMapId, number>;
  levelEvaluation: LevelEvaluationSummary;
  maps: Record<LearningMapId, LearningMapProgressSnapshot>;
  completedChallengeCount: number;
  availableChallengeIds: string[];
}

export interface CompleteChallengeInput {
  userId: string;
  challengeId: string;
  attemptToken: string;
  nodeId?: string;
  mapId?: LearningMapId;
  selectedLevel: MainUserLevel;
  stageDurations: {
    stage1Sec: number;
    stage2Sec: number;
    stage3Sec: number;
  };
  answers: ChallengeSubmissionInput["answers"];
  recordingDurationSec: number;
  aiAssessment?: ChallengeSubmissionInput["aiAssessment"];
}

export interface ChallengeCompletionResult {
  alreadyAwarded: boolean;
  historyId: string;
  challengeId: string;
  stageDurations: {
    stage1Sec: number;
    stage2Sec: number;
    stage3Sec: number;
  };
  scores: Record<LearningMapId, number>;
  xpEarned: Record<LearningMapId, number>;
  xpBefore: Record<LearningMapId, number>;
  xpAfter: Record<LearningMapId, number>;
  levelBefore: MainUserLevel;
  levelAfter: MainUserLevel;
  leveledUp: boolean;
  isAiEvaluated: boolean;
  evaluationSource: "ai_assessment" | "provisional_completion";
  levelEvaluation: LevelEvaluationSummary;
  snapshot: UserProgressSnapshot;
}

/**
 * Ensures persistent user_progress & learning_map_progress rows exist for a user
 * without deleting or mutating existing data.
 */
function ensureUserProgress(db: DatabaseSync, userId: string): void {
  const existing = db
    .prepare("SELECT user_id FROM user_progress WHERE user_id = ? LIMIT 1")
    .get(userId) as { user_id: string } | undefined;

  if (existing) {
    // Ensure all 3 learning_map_progress rows exist
    const mapCount = db
      .prepare("SELECT COUNT(*) AS cnt FROM learning_map_progress WHERE user_id = ?")
      .get(userId) as { cnt: number };
    if (mapCount.cnt === 3) return;
  }

  const now = new Date().toISOString();
  const isDevLearner = userId === "usr_maya_01";
  const isDevAdmin = userId === "usr_admin_01";

  const initialLevel: MainUserLevel = isDevAdmin ? "Advanced" : "Beginner";
  const initialXp: Record<LearningMapId, number> = isDevAdmin
    ? {
        "understanding-problems": 1080,
        "analyzing-perspectives": 1040,
        speaking: 1120,
      }
    : isDevLearner
    ? {
        "understanding-problems": 225,
        "analyzing-perspectives": 235,
        speaking: 220,
      }
    : {
        "understanding-problems": 0,
        "analyzing-perspectives": 0,
        speaking: 0,
      };

  const initialCompletedNodes: Record<LearningMapId, string[]> = isDevAdmin
    ? {
        "understanding-problems": ["up-1", "up-2", "up-3", "up-m1", "up-4", "up-5"],
        "analyzing-perspectives": ["ap-1", "ap-2", "ap-3", "ap-m1", "ap-4", "ap-5"],
        speaking: ["sp-1", "sp-2", "sp-3", "sp-m1", "sp-4", "sp-5"],
      }
    : isDevLearner
    ? {
        "understanding-problems": ["up-1", "up-2"],
        "analyzing-perspectives": ["ap-1", "ap-2"],
        speaking: ["sp-1", "sp-2"],
      }
    : {
        "understanding-problems": [],
        "analyzing-perspectives": [],
        speaking: [],
      };

  if (!existing) {
    db.prepare(
      `INSERT OR IGNORE INTO user_progress (
        user_id, current_level, xp_understanding, xp_analyzing, xp_speaking, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      userId,
      initialLevel,
      initialXp["understanding-problems"],
      initialXp["analyzing-perspectives"],
      initialXp.speaking,
      now
    );

    const totalXp =
      initialXp["understanding-problems"] +
      initialXp["analyzing-perspectives"] +
      initialXp.speaking;
    db.prepare("UPDATE users SET total_xp = ? WHERE id = ?").run(totalXp, userId);

    // Seed 2 baseline completed challenges for the dev learner so 3-challenge consistency
    // can be tested live on the very next real challenge completion
    if (isDevLearner) {
      const existingHist = db
        .prepare("SELECT COUNT(*) AS cnt FROM challenge_history WHERE user_id = ?")
        .get(userId) as { cnt: number };

      if (existingHist.cnt === 0) {
        const yesterday = new Date(Date.now() - 86400_000).toISOString();
        const twoDaysAgo = new Date(Date.now() - 2 * 86400_000).toISOString();

        const seedHist = [
          {
            id: "hist_seed_maya_1",
            challengeId: "seed_warmup_01",
            nodeScope: "up-1",
            token: "seed_attempt_maya_1",
            d1: 118,
            d2: 142,
            d3: 75,
            s1: 82,
            s2: 79,
            s3: 80,
            xp1: 110,
            xp2: 115,
            xp3: 108,
            at: twoDaysAgo,
          },
          {
            id: "hist_seed_maya_2",
            challengeId: "seed_warmup_02",
            nodeScope: "up-2",
            token: "seed_attempt_maya_2",
            d1: 105,
            d2: 130,
            d3: 84,
            s1: 84,
            s2: 81,
            s3: 85,
            xp1: 115,
            xp2: 120,
            xp3: 112,
            at: yesterday,
          },
        ];

        const insertHist = db.prepare(
          `INSERT OR IGNORE INTO challenge_history (
            id, user_id, challenge_id, node_scope, attempt_token, status, selected_level,
            stage1_duration_sec, stage2_duration_sec, stage3_duration_sec,
            score_understanding, score_analyzing, score_speaking,
            xp_understanding, xp_analyzing, xp_speaking,
            evaluation_source, leveled_up, level_before, level_after, completed_at
          ) VALUES (?, ?, ?, ?, ?, 'completed', 'Beginner', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'provisional_completion', 0, 'Beginner', 'Beginner', ?)`
        );

        const insertTx = db.prepare(
          `INSERT OR IGNORE INTO xp_transactions (
            id, user_id, challenge_history_id, challenge_id, map_id, xp_earned, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`
        );

        for (const h of seedHist) {
          insertHist.run(
            h.id,
            userId,
            h.challengeId,
            h.nodeScope,
            h.token,
            h.d1,
            h.d2,
            h.d3,
            h.s1,
            h.s2,
            h.s3,
            h.xp1,
            h.xp2,
            h.xp3,
            h.at
          );
          insertTx.run(
            `tx_${h.id}_up`,
            userId,
            h.id,
            h.challengeId,
            "understanding-problems",
            h.xp1,
            h.at
          );
          insertTx.run(
            `tx_${h.id}_ap`,
            userId,
            h.id,
            h.challengeId,
            "analyzing-perspectives",
            h.xp2,
            h.at
          );
          insertTx.run(
            `tx_${h.id}_sp`,
            userId,
            h.id,
            h.challengeId,
            "speaking",
            h.xp3,
            h.at
          );
        }
      }
    }
  }

  for (const mapId of LEARNING_MAP_IDS) {
    const completedNodes = initialCompletedNodes[mapId];
    const resolved = resolveLearningMapNodes(mapId, completedNodes, initialXp[mapId]);
    db.prepare(
      `INSERT OR IGNORE INTO learning_map_progress (
        user_id, map_id, total_xp, completed_node_ids, current_node_id, completion_percentage, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      userId,
      mapId,
      initialXp[mapId],
      JSON.stringify(completedNodes),
      resolved.currentNodeId,
      resolved.pathCompletionPercent,
      now
    );
  }
}

function getRecentScoresByMap(
  db: DatabaseSync,
  userId: string
): Record<LearningMapId, number[]> {
  const rows = db
    .prepare(
      `SELECT score_understanding, score_analyzing, score_speaking
       FROM challenge_history
       WHERE user_id = ? AND status = 'completed'
       ORDER BY completed_at DESC, rowid DESC
       LIMIT 3`
    )
    .all(userId) as Record<string, unknown>[];

  return {
    "understanding-problems": rows
      .map((r) => Number(r.score_understanding))
      .filter((n) => Number.isFinite(n) && n > 0),
    "analyzing-perspectives": rows
      .map((r) => Number(r.score_analyzing))
      .filter((n) => Number.isFinite(n) && n > 0),
    speaking: rows
      .map((r) => Number(r.score_speaking))
      .filter((n) => Number.isFinite(n) && n > 0),
  };
}

export function getUserProgressSnapshot(userId: string): UserProgressSnapshot {
  const db = getDb();
  ensureUserProgress(db, userId);

  const progRow = db
    .prepare("SELECT * FROM user_progress WHERE user_id = ? LIMIT 1")
    .get(userId) as Record<string, unknown>;

  const currentLevel = String(progRow.current_level || "Beginner") as MainUserLevel;
  const xpByMap: Record<LearningMapId, number> = {
    "understanding-problems": Number(progRow.xp_understanding || 0),
    "analyzing-perspectives": Number(progRow.xp_analyzing || 0),
    speaking: Number(progRow.xp_speaking || 0),
  };

  const recentScoresByMap = getRecentScoresByMap(db, userId);
  const levelEvaluation = evaluateLevelProgression({
    currentLevel,
    xpByMap,
    recentScoresByMap,
  });

  const mapRows = db
    .prepare("SELECT * FROM learning_map_progress WHERE user_id = ?")
    .all(userId) as Record<string, unknown>[];

  const mapRowById = new Map<string, Record<string, unknown>>();
  for (const r of mapRows) {
    mapRowById.set(String(r.map_id), r);
  }

  const maps = {} as Record<LearningMapId, LearningMapProgressSnapshot>;
  for (const mapId of LEARNING_MAP_IDS) {
    const row = mapRowById.get(mapId);
    const completedNodeIds = safeParseJson<string[]>(row?.completed_node_ids, []);
    const mapXp = xpByMap[mapId];
    const resolved = resolveLearningMapNodes(mapId, completedNodeIds, mapXp);
    const xpEval = levelEvaluation.perMap[mapId];

    maps[mapId] = {
      mapId,
      totalXp: mapXp,
      completedNodeIds,
      currentNodeId: resolved.currentNodeId,
      completedCount: resolved.completedCount,
      totalCount: resolved.totalCount,
      pathCompletionPercent: resolved.pathCompletionPercent,
      xpProgressPercent: xpEval.xpProgressPercent,
      nextLevelTargetXp: xpEval.nextLevelTargetXp,
      nodes: resolved.nodes,
    };
  }

  const countRow = db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM challenge_history WHERE user_id = ? AND status = 'completed'"
    )
    .get(userId) as { cnt: number };

  const publishedContentRows = db
    .prepare(
      `SELECT c.id
       FROM contents c
       INNER JOIN users u ON u.id = c.created_by
       WHERE c.status = 'published' AND u.role IN ('admin', 'super_admin')
       ORDER BY c.sort_order ASC, c.created_at DESC
       LIMIT 24`
    )
    .all() as { id: string }[];

  return {
    userId,
    currentLevel,
    totalXp:
      xpByMap["understanding-problems"] +
      xpByMap["analyzing-perspectives"] +
      xpByMap.speaking,
    xpByMap,
    levelEvaluation,
    maps,
    completedChallengeCount: Number(countRow?.cnt || 0),
    availableChallengeIds: publishedContentRows.map((r) => r.id),
  };
}

/**
 * Atomic, strictly idempotent challenge completion transaction:
 * - Prevents duplicate XP awards on page refresh, replay of same attemptToken, or duplicate (user_id, challenge_id, node_scope).
 * - Updates user_progress, challenge_history, xp_transactions, learning_map_progress, and users.total_xp consistently.
 */
export function completeChallengeAndAwardXp(
  input: CompleteChallengeInput
): ChallengeCompletionResult {
  const db = getDb();
  ensureUserProgress(db, input.userId);

  const nodeScope = input.nodeId ? `node:${input.nodeId}` : "discover";

  db.exec("BEGIN IMMEDIATE");
  try {
    // 1. Strict idempotency guard: check attemptToken OR (user_id, challenge_id, node_scope)
    const existingRow = db
      .prepare(
        `SELECT * FROM challenge_history
         WHERE attempt_token = ?
            OR (user_id = ? AND challenge_id = ? AND node_scope = ?)
         LIMIT 1`
      )
      .get(
        input.attemptToken,
        input.userId,
        input.challengeId,
        nodeScope
      ) as Record<string, unknown> | undefined;

    if (existingRow) {
      db.exec("COMMIT");
      const snapshot = getUserProgressSnapshot(input.userId);
      const earned: Record<LearningMapId, number> = {
        "understanding-problems": Number(existingRow.xp_understanding || 0),
        "analyzing-perspectives": Number(existingRow.xp_analyzing || 0),
        speaking: Number(existingRow.xp_speaking || 0),
      };
      const xpBefore: Record<LearningMapId, number> = {
        "understanding-problems": Math.max(
          0,
          snapshot.xpByMap["understanding-problems"] - earned["understanding-problems"]
        ),
        "analyzing-perspectives": Math.max(
          0,
          snapshot.xpByMap["analyzing-perspectives"] - earned["analyzing-perspectives"]
        ),
        speaking: Math.max(0, snapshot.xpByMap.speaking - earned.speaking),
      };

      return {
        alreadyAwarded: true,
        historyId: String(existingRow.id),
        challengeId: String(existingRow.challenge_id),
        stageDurations: {
          stage1Sec: Number(existingRow.stage1_duration_sec || 0),
          stage2Sec: Number(existingRow.stage2_duration_sec || 0),
          stage3Sec: Number(existingRow.stage3_duration_sec || 0),
        },
        scores: {
          "understanding-problems": Number(existingRow.score_understanding || 0),
          "analyzing-perspectives": Number(existingRow.score_analyzing || 0),
          speaking: Number(existingRow.score_speaking || 0),
        },
        xpEarned: earned,
        xpBefore,
        xpAfter: snapshot.xpByMap,
        levelBefore: String(existingRow.level_before || snapshot.currentLevel) as MainUserLevel,
        levelAfter: String(existingRow.level_after || snapshot.currentLevel) as MainUserLevel,
        leveledUp: Boolean(existingRow.leveled_up),
        isAiEvaluated: existingRow.evaluation_source === "ai_assessment",
        evaluationSource:
          existingRow.evaluation_source === "ai_assessment"
            ? "ai_assessment"
            : "provisional_completion",
        levelEvaluation: snapshot.levelEvaluation,
        snapshot,
      };
    }

    // 2. Load current user_progress inside lock
    const progRow = db
      .prepare("SELECT * FROM user_progress WHERE user_id = ? LIMIT 1")
      .get(input.userId) as Record<string, unknown>;

    const levelBefore = String(progRow.current_level || "Beginner") as MainUserLevel;
    const xpBefore: Record<LearningMapId, number> = {
      "understanding-problems": Number(progRow.xp_understanding || 0),
      "analyzing-perspectives": Number(progRow.xp_analyzing || 0),
      speaking: Number(progRow.xp_speaking || 0),
    };

    // 3. Evaluate scores & independent XP rewards (XP Reward = Learning Map Score)
    const evalResult = challengeEvaluationService.evaluate({
      userLevel: levelBefore,
      selectedLevel: input.selectedLevel,
      answers: input.answers,
      recordingDurationSec: input.recordingDurationSec,
      stageDurations: input.stageDurations,
      aiAssessment: input.aiAssessment,
    });

    const xpAfter: Record<LearningMapId, number> = {
      "understanding-problems":
        xpBefore["understanding-problems"] +
        evalResult.xpRewards["understanding-problems"],
      "analyzing-perspectives":
        xpBefore["analyzing-perspectives"] +
        evalResult.xpRewards["analyzing-perspectives"],
      speaking: xpBefore.speaking + evalResult.xpRewards.speaking,
    };

    const now = new Date().toISOString();
    const historyId = `hist_${crypto.randomUUID().slice(0, 12)}`;

    // 4. Insert challenge_history first so recent 3-challenge average includes this completion
    db.prepare(
      `INSERT INTO challenge_history (
        id, user_id, challenge_id, node_scope, attempt_token, status, selected_level,
        stage1_duration_sec, stage2_duration_sec, stage3_duration_sec,
        score_understanding, score_analyzing, score_speaking,
        xp_understanding, xp_analyzing, xp_speaking,
        evaluation_source, leveled_up, level_before, level_after, completed_at
      ) VALUES (?, ?, ?, ?, ?, 'completed', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`
    ).run(
      historyId,
      input.userId,
      input.challengeId,
      nodeScope,
      input.attemptToken,
      input.selectedLevel,
      Math.max(1, Math.round(input.stageDurations.stage1Sec)),
      Math.max(1, Math.round(input.stageDurations.stage2Sec)),
      Math.max(1, Math.round(input.stageDurations.stage3Sec)),
      evalResult.scores["understanding-problems"],
      evalResult.scores["analyzing-perspectives"],
      evalResult.scores.speaking,
      evalResult.xpRewards["understanding-problems"],
      evalResult.xpRewards["analyzing-perspectives"],
      evalResult.xpRewards.speaking,
      evalResult.evaluationSource,
      levelBefore,
      levelBefore,
      now
    );

    // 5. Insert traceable XP transactions (strictly 1 per Learning Map)
    const insertTx = db.prepare(
      `INSERT INTO xp_transactions (
        id, user_id, challenge_history_id, challenge_id, map_id, xp_earned, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const mapId of LEARNING_MAP_IDS) {
      insertTx.run(
        `tx_${crypto.randomUUID().slice(0, 12)}`,
        input.userId,
        historyId,
        input.challengeId,
        mapId,
        evalResult.xpRewards[mapId],
        now
      );
    }

    // 6. Check 5-level progression requirements (all 3 maps XP + avg of last 3 challenges)
    const recentScores = getRecentScoresByMap(db, input.userId);
    const postEval = evaluateLevelProgression({
      currentLevel: levelBefore,
      xpByMap: xpAfter,
      recentScoresByMap: recentScores,
    });

    let levelAfter: MainUserLevel = levelBefore;
    let leveledUp = false;
    let finalLevelEval = postEval;

    if (postEval.eligibleForLevelUp && postEval.nextLevel) {
      levelAfter = postEval.nextLevel;
      leveledUp = true;
      db.prepare(
        "UPDATE challenge_history SET leveled_up = 1, level_after = ? WHERE id = ?"
      ).run(levelAfter, historyId);

      // Re-evaluate progress bars against the newly unlocked level's next target
      finalLevelEval = evaluateLevelProgression({
        currentLevel: levelAfter,
        xpByMap: xpAfter,
        recentScoresByMap: recentScores,
      });
    }

    // 7. Persist updated user_progress and sync users.total_xp
    db.prepare(
      `UPDATE user_progress
       SET current_level = ?,
           xp_understanding = ?,
           xp_analyzing = ?,
           xp_speaking = ?,
           updated_at = ?
       WHERE user_id = ?`
    ).run(
      levelAfter,
      xpAfter["understanding-problems"],
      xpAfter["analyzing-perspectives"],
      xpAfter.speaking,
      now,
      input.userId
    );

    const newTotalXp =
      xpAfter["understanding-problems"] +
      xpAfter["analyzing-perspectives"] +
      xpAfter.speaking;
    db.prepare("UPDATE users SET total_xp = ? WHERE id = ?").run(
      newTotalXp,
      input.userId
    );

    // 8. Advance Learning Map node progress across the 3 independent maps
    for (const mapId of LEARNING_MAP_IDS) {
      const mapRow = db
        .prepare(
          "SELECT completed_node_ids FROM learning_map_progress WHERE user_id = ? AND map_id = ?"
        )
        .get(input.userId, mapId) as { completed_node_ids: string } | undefined;

      const completedIds = safeParseJson<string[]>(mapRow?.completed_node_ids, []);
      const completedSet = new Set(completedIds);

      // Resolve current node state using updated XP for this map
      const preResolved = resolveLearningMapNodes(mapId, completedIds, xpAfter[mapId]);

      if (input.mapId === mapId && input.nodeId) {
        // Explicit Learning Map node completion
        const validNode = LEARNING_MAPS[mapId].nodes.find((n) => n.id === input.nodeId);
        if (validNode) {
          completedSet.add(validNode.id);
        }
      } else {
        // Completing a full 3-stage challenge advances the currently unlocked node on each map
        const activeNode = preResolved.nodes.find((n) => n.status === "current");
        if (activeNode) {
          completedSet.add(activeNode.id);
        }
      }

      const nextCompletedIds = LEARNING_MAPS[mapId].nodes
        .map((n) => n.id)
        .filter((id) => completedSet.has(id));
      const nextResolved = resolveLearningMapNodes(
        mapId,
        nextCompletedIds,
        xpAfter[mapId]
      );

      db.prepare(
        `UPDATE learning_map_progress
         SET total_xp = ?,
             completed_node_ids = ?,
             current_node_id = ?,
             completion_percentage = ?,
             updated_at = ?
         WHERE user_id = ? AND map_id = ?`
      ).run(
        xpAfter[mapId],
        JSON.stringify(nextCompletedIds),
        nextResolved.currentNodeId,
        nextResolved.pathCompletionPercent,
        now,
        input.userId,
        mapId
      );
    }

    // 9. Advance first incomplete daily quest gently if present
    const pendingQuest = db
      .prepare(
        "SELECT id, progress, target FROM user_quests WHERE user_id = ? AND completed = 0 ORDER BY rowid ASC LIMIT 1"
      )
      .get(input.userId) as { id: string; progress: number; target: number } | undefined;

    if (pendingQuest) {
      const nextProg = Math.min(pendingQuest.target, pendingQuest.progress + 1);
      const isDone = nextProg >= pendingQuest.target ? 1 : 0;
      db.prepare(
        "UPDATE user_quests SET progress = ?, completed = ? WHERE id = ?"
      ).run(nextProg, isDone, pendingQuest.id);
    }

    db.exec("COMMIT");

    const snapshot = getUserProgressSnapshot(input.userId);
    return {
      alreadyAwarded: false,
      historyId,
      challengeId: input.challengeId,
      stageDurations: {
        stage1Sec: Math.max(1, Math.round(input.stageDurations.stage1Sec)),
        stage2Sec: Math.max(1, Math.round(input.stageDurations.stage2Sec)),
        stage3Sec: Math.max(1, Math.round(input.stageDurations.stage3Sec)),
      },
      scores: evalResult.scores,
      xpEarned: evalResult.xpRewards,
      xpBefore,
      xpAfter,
      levelBefore,
      levelAfter,
      leveledUp,
      isAiEvaluated: evalResult.isAiEvaluated,
      evaluationSource: evalResult.evaluationSource,
      levelEvaluation: finalLevelEval,
      snapshot,
    };
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function listUserChallengeHistory(
  userId: string,
  limit = 20
): ChallengeHistoryRecord[] {
  const db = getDb();
  ensureUserProgress(db, userId);

  const rows = db
    .prepare(
      `SELECT ch.*,
              COALESCE(c.title, 'Warmup Critical Thinking Challenge') AS challenge_title,
              COALESCE(cat.name, 'Critical Thinking') AS category_name
       FROM challenge_history ch
       LEFT JOIN contents c ON c.id = ch.challenge_id
       LEFT JOIN categories cat ON cat.id = c.category_id
       WHERE ch.user_id = ?
       ORDER BY ch.completed_at DESC, ch.rowid DESC
       LIMIT ?`
    )
    .all(userId, Math.min(Math.max(limit, 1), 100)) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    user_id: String(r.user_id),
    challenge_id: String(r.challenge_id),
    challenge_title: String(r.challenge_title),
    category_name: String(r.category_name),
    node_scope: String(r.node_scope || "discover"),
    selected_level: String(r.selected_level || "Beginner") as MainUserLevel,
    stage1_duration_sec: Number(r.stage1_duration_sec || 0),
    stage2_duration_sec: Number(r.stage2_duration_sec || 0),
    stage3_duration_sec: Number(r.stage3_duration_sec || 0),
    score_understanding: Number(r.score_understanding || 0),
    score_analyzing: Number(r.score_analyzing || 0),
    score_speaking: Number(r.score_speaking || 0),
    xp_understanding: Number(r.xp_understanding || 0),
    xp_analyzing: Number(r.xp_analyzing || 0),
    xp_speaking: Number(r.xp_speaking || 0),
    evaluation_source:
      r.evaluation_source === "ai_assessment"
        ? "ai_assessment"
        : "provisional_completion",
    leveled_up: Boolean(r.leveled_up),
    level_before: String(r.level_before || "Beginner") as MainUserLevel,
    level_after: String(r.level_after || "Beginner") as MainUserLevel,
    completed_at: String(r.completed_at),
  }));
}

export function listUserXpTransactions(
  userId: string,
  limit = 30
): XpTransactionRecord[] {
  const db = getDb();
  ensureUserProgress(db, userId);

  const rows = db
    .prepare(
      `SELECT * FROM xp_transactions
       WHERE user_id = ?
       ORDER BY created_at DESC, rowid DESC
       LIMIT ?`
    )
    .all(userId, Math.min(Math.max(limit, 1), 100)) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    user_id: String(r.user_id),
    challenge_history_id: String(r.challenge_history_id),
    challenge_id: String(r.challenge_id),
    map_id: String(r.map_id) as LearningMapId,
    xp_earned: Number(r.xp_earned || 0),
    created_at: String(r.created_at),
  }));
}

// ============================================================================
// ENERGY CONFIGURATION & SERVER-TIME ENERGY SYSTEM (Part D & I)
// ============================================================================

export function getEnergyConfig(): EnergySystemConfig {
  const db = getDb();
  const row = db
    .prepare("SELECT value FROM app_settings WHERE key = 'energy_config' LIMIT 1")
    .get() as { value: string } | undefined;

  if (!row) return { ...DEFAULT_ENERGY_CONFIG };
  const parsed = safeParseJson<Partial<EnergySystemConfig>>(row.value, {});
  return {
    maxEnergy: Number(parsed.maxEnergy) || DEFAULT_ENERGY_CONFIG.maxEnergy,
    challengeCost: Number(parsed.challengeCost) || DEFAULT_ENERGY_CONFIG.challengeCost,
    recoveryIntervalMinutes:
      Number(parsed.recoveryIntervalMinutes) ||
      DEFAULT_ENERGY_CONFIG.recoveryIntervalMinutes,
  };
}

export function updateEnergyConfig(
  next: EnergySystemConfig
): EnergySystemConfig {
  const db = getDb();
  const clean: EnergySystemConfig = {
    maxEnergy: Math.max(1, Math.min(20, Math.round(next.maxEnergy))),
    challengeCost: Math.max(1, Math.min(10, Math.round(next.challengeCost))),
    recoveryIntervalMinutes: Math.max(
      1,
      Math.min(1440, Math.round(next.recoveryIntervalMinutes))
    ),
  };
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES ('energy_config', ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(JSON.stringify(clean), now);

  return clean;
}

function syncUserEnergyInTx(
  db: DatabaseSync,
  userId: string,
  config: EnergySystemConfig
): UserEnergyState {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  let row = db
    .prepare("SELECT * FROM user_energy WHERE user_id = ? LIMIT 1")
    .get(userId) as Record<string, unknown> | undefined;

  if (!row) {
    db.prepare(
      `INSERT INTO user_energy (
        user_id, current_energy, max_energy, last_recovery_at, next_recovery_at, updated_at
      ) VALUES (?, ?, ?, ?, NULL, ?)`
    ).run(userId, config.maxEnergy, config.maxEnergy, nowIso, nowIso);

    return {
      userId,
      currentEnergy: config.maxEnergy,
      maxEnergy: config.maxEnergy,
      challengeCost: config.challengeCost,
      recoveryIntervalMinutes: config.recoveryIntervalMinutes,
      lastRecoveryAt: nowIso,
      nextRecoveryAt: null,
      secondsUntilNextRecovery: 0,
      serverTime: nowIso,
    };
  }

  const storedEnergy = Number(row.current_energy ?? config.maxEnergy);
  const lastRecoveryAt = String(row.last_recovery_at || nowIso);

  const calc = calculateEnergyRecovery({
    currentEnergy: storedEnergy,
    maxEnergy: config.maxEnergy,
    lastRecoveryAt,
    recoveryIntervalMinutes: config.recoveryIntervalMinutes,
    nowMs,
  });

  if (
    calc.recoveredUnits > 0 ||
    Number(row.max_energy) !== config.maxEnergy ||
    calc.nextEnergy !== storedEnergy ||
    String(row.next_recovery_at || "") !== String(calc.nextRecoveryAt || "")
  ) {
    db.prepare(
      `UPDATE user_energy
       SET current_energy = ?,
           max_energy = ?,
           last_recovery_at = ?,
           next_recovery_at = ?,
           updated_at = ?
       WHERE user_id = ?`
    ).run(
      calc.nextEnergy,
      config.maxEnergy,
      calc.nextLastRecoveryAt,
      calc.nextRecoveryAt,
      nowIso,
      userId
    );

    if (calc.recoveredUnits > 0) {
      db.prepare(
        `INSERT INTO energy_transactions (
          id, user_id, challenge_session_id, transaction_type, energy_amount, reason, created_at
        ) VALUES (?, ?, NULL, 'recovery', ?, ?, ?)`
      ).run(
        `etx_${crypto.randomUUID().slice(0, 12)}`,
        userId,
        calc.recoveredUnits,
        `Auto-recovery (+${calc.recoveredUnits} energy)`,
        nowIso
      );
    }
  }

  return {
    userId,
    currentEnergy: calc.nextEnergy,
    maxEnergy: config.maxEnergy,
    challengeCost: config.challengeCost,
    recoveryIntervalMinutes: config.recoveryIntervalMinutes,
    lastRecoveryAt: calc.nextLastRecoveryAt,
    nextRecoveryAt: calc.nextRecoveryAt,
    secondsUntilNextRecovery: calc.secondsUntilNextRecovery,
    serverTime: nowIso,
  };
}

export function getUserEnergyState(userId: string): UserEnergyState {
  const db = getDb();
  const config = getEnergyConfig();
  db.exec("BEGIN IMMEDIATE");
  try {
    const state = syncUserEnergyInTx(db, userId, config);
    db.exec("COMMIT");
    return state;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function listUserEnergyTransactions(
  userId: string,
  limit = 20
): EnergyTransactionRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT * FROM energy_transactions
       WHERE user_id = ?
       ORDER BY created_at DESC, rowid DESC
       LIMIT ?`
    )
    .all(userId, Math.min(Math.max(limit, 1), 100)) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    challengeSessionId: r.challenge_session_id ? String(r.challenge_session_id) : null,
    transactionType: String(r.transaction_type) as EnergyTransactionType,
    energyAmount: Number(r.energy_amount || 0),
    reason: String(r.reason || ""),
    createdAt: String(r.created_at),
  }));
}

export function adjustUserEnergyAdmin(input: {
  userId: string;
  delta: number;
  reason?: string;
}): UserEnergyState {
  const db = getDb();
  const config = getEnergyConfig();
  const nowIso = new Date().toISOString();

  db.exec("BEGIN IMMEDIATE");
  try {
    const current = syncUserEnergyInTx(db, input.userId, config);
    const nextVal = Math.max(
      0,
      Math.min(config.maxEnergy, current.currentEnergy + Math.round(input.delta))
    );
    const actualDelta = nextVal - current.currentEnergy;

    const intervalMs = config.recoveryIntervalMinutes * 60_000;
    const nextRecoveryAt =
      nextVal >= config.maxEnergy
        ? null
        : current.nextRecoveryAt || new Date(Date.now() + intervalMs).toISOString();

    db.prepare(
      `UPDATE user_energy
       SET current_energy = ?,
           last_recovery_at = ?,
           next_recovery_at = ?,
           updated_at = ?
       WHERE user_id = ?`
    ).run(
      nextVal,
      nextVal >= config.maxEnergy ? nowIso : current.lastRecoveryAt,
      nextRecoveryAt,
      nowIso,
      input.userId
    );

    if (actualDelta !== 0) {
      db.prepare(
        `INSERT INTO energy_transactions (
          id, user_id, challenge_session_id, transaction_type, energy_amount, reason, created_at
        ) VALUES (?, ?, NULL, 'admin_adjustment', ?, ?, ?)`
      ).run(
        `etx_${crypto.randomUUID().slice(0, 12)}`,
        input.userId,
        actualDelta,
        input.reason || "Penyesuaian energi oleh admin",
        nowIso
      );
    }

    const updated = syncUserEnergyInTx(db, input.userId, config);
    db.exec("COMMIT");
    return updated;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

// ============================================================================
// CHALLENGE SESSIONS (Atomic Energy Deduction, Resume, Safe Refund)
// ============================================================================

function mapChallengeSessionRow(
  row: Record<string, unknown>
): ChallengeSessionRecord {
  const rawAnswers = safeParseJson<Partial<ChallengeSessionRecord["answers"]>>(
    row.answers_json,
    {}
  );
  const stageNum = Number(row.stage_progress || 1);

  return {
    id: String(row.id),
    user_id: String(row.user_id),
    challenge_id: String(row.challenge_id),
    node_scope: String(row.node_scope || "discover"),
    selected_level: String(row.selected_level || "Beginner") as MainUserLevel,
    session_status: String(
      row.session_status || "active"
    ) as ChallengeSessionRecord["session_status"],
    evaluation_status: String(
      row.evaluation_status || "pending"
    ) as ChallengeSessionRecord["evaluation_status"],
    energy_transaction_id: row.energy_transaction_id
      ? String(row.energy_transaction_id)
      : null,
    stage_progress: stageNum === 3 ? 3 : stageNum === 2 ? 2 : 1,
    stage1_duration_sec: Number(row.stage1_duration_sec || 0),
    stage2_duration_sec: Number(row.stage2_duration_sec || 0),
    stage3_duration_sec: Number(row.stage3_duration_sec || 0),
    answers: {
      stage1Q1: String(rawAnswers.stage1Q1 || ""),
      stage1Q2: String(rawAnswers.stage1Q2 || ""),
      stage2Q1: String(rawAnswers.stage2Q1 || ""),
      stage2Q2: String(rawAnswers.stage2Q2 || ""),
    },
    transcript: String(row.transcript || ""),
    audio_duration_sec: Number(row.audio_duration_sec || 0),
    evaluation_error: row.evaluation_error ? String(row.evaluation_error) : null,
    started_at: String(row.started_at),
    completed_at: row.completed_at ? String(row.completed_at) : null,
  };
}

export function getActiveChallengeSession(
  userId: string,
  challengeId: string,
  nodeId?: string
): ChallengeSessionRecord | null {
  const db = getDb();
  const nodeScope = nodeId ? `node:${nodeId}` : "discover";
  const row = db
    .prepare(
      `SELECT * FROM challenge_sessions
       WHERE user_id = ? AND challenge_id = ? AND node_scope = ? AND session_status = 'active'
       ORDER BY started_at DESC
       LIMIT 1`
    )
    .get(userId, challengeId, nodeScope) as Record<string, unknown> | undefined;

  return row ? mapChallengeSessionRow(row) : null;
}

export function getChallengeSessionById(
  sessionId: string,
  ownerUserId: string
): ChallengeSessionRecord | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT * FROM challenge_sessions WHERE id = ? AND user_id = ? LIMIT 1"
    )
    .get(sessionId, ownerUserId) as Record<string, unknown> | undefined;
  return row ? mapChallengeSessionRow(row) : null;
}

export function startOrResumeChallengeSession(input: {
  userId: string;
  challengeId: string;
  nodeId?: string;
  selectedLevel: MainUserLevel;
}):
  | {
      ok: true;
      resumed: boolean;
      session: ChallengeSessionRecord;
      energy: UserEnergyState;
    }
  | {
      ok: false;
      code: "OUT_OF_ENERGY";
      energy: UserEnergyState;
    } {
  const db = getDb();
  const config = getEnergyConfig();
  const nodeScope = input.nodeId ? `node:${input.nodeId}` : "discover";
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  db.exec("BEGIN IMMEDIATE");
  try {
    // 1. Always sync server-time energy recovery first
    const energyBefore = syncUserEnergyInTx(db, input.userId, config);

    // 2. If user already has an unfinished active session for this challenge, RESUME with 0 energy cost
    const existing = db
      .prepare(
        `SELECT * FROM challenge_sessions
         WHERE user_id = ? AND challenge_id = ? AND node_scope = ? AND session_status = 'active'
         ORDER BY started_at DESC
         LIMIT 1`
      )
      .get(input.userId, input.challengeId, nodeScope) as
      | Record<string, unknown>
      | undefined;

    if (existing) {
      db.exec("COMMIT");
      return {
        ok: true,
        resumed: true,
        session: mapChallengeSessionRow(existing),
        energy: energyBefore,
      };
    }

    // 3. Validate sufficient energy before creating a new session
    if (energyBefore.currentEnergy < config.challengeCost) {
      db.exec("COMMIT");
      return {
        ok: false,
        code: "OUT_OF_ENERGY",
        energy: energyBefore,
      };
    }

    // 4. Atomically consume energy, record transaction, and create active challenge session
    const sessionId = `cs_${crypto.randomUUID().slice(0, 12)}`;
    const txId = `etx_${crypto.randomUUID().slice(0, 12)}`;
    const wasFull = energyBefore.currentEnergy >= config.maxEnergy;
    const nextEnergy = Math.max(0, energyBefore.currentEnergy - config.challengeCost);
    const intervalMs = config.recoveryIntervalMinutes * 60_000;
    const nextLastRecoveryAt = wasFull ? nowIso : energyBefore.lastRecoveryAt;
    const nextRecoveryAt =
      nextEnergy >= config.maxEnergy
        ? null
        : new Date(Date.parse(nextLastRecoveryAt) + intervalMs).toISOString();

    db.prepare(
      `UPDATE user_energy
       SET current_energy = ?,
           last_recovery_at = ?,
           next_recovery_at = ?,
           updated_at = ?
       WHERE user_id = ?`
    ).run(nextEnergy, nextLastRecoveryAt, nextRecoveryAt, nowIso, input.userId);

    db.prepare(
      `INSERT INTO energy_transactions (
        id, user_id, challenge_session_id, transaction_type, energy_amount, reason, created_at
      ) VALUES (?, ?, ?, 'challenge_consumption', ?, ?, ?)`
    ).run(
      txId,
      input.userId,
      sessionId,
      -config.challengeCost,
      `Start challenge ${input.challengeId}`,
      nowIso
    );

    db.prepare(
      `INSERT INTO challenge_sessions (
        id, user_id, challenge_id, node_scope, selected_level,
        session_status, evaluation_status, energy_transaction_id,
        stage_progress, answers_json, started_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'active', 'pending', ?, 1, '{}', ?, ?)`
    ).run(
      sessionId,
      input.userId,
      input.challengeId,
      nodeScope,
      input.selectedLevel,
      txId,
      nowIso,
      nowIso
    );

    const createdRow = db
      .prepare("SELECT * FROM challenge_sessions WHERE id = ?")
      .get(sessionId) as Record<string, unknown>;
    const energyAfter = syncUserEnergyInTx(db, input.userId, config);

    db.exec("COMMIT");

    return {
      ok: true,
      resumed: false,
      session: mapChallengeSessionRow(createdRow),
      energy: energyAfter,
    };
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function saveChallengeSessionDraft(input: {
  sessionId: string;
  userId: string;
  stageProgress?: 1 | 2 | 3;
  stageDurations?: { stage1Sec: number; stage2Sec: number; stage3Sec: number };
  answers?: ChallengeSessionRecord["answers"];
}): ChallengeSessionRecord | null {
  const db = getDb();
  const existing = getChallengeSessionById(input.sessionId, input.userId);
  if (!existing || existing.session_status !== "active") return null;

  const nowIso = new Date().toISOString();
  db.prepare(
    `UPDATE challenge_sessions
     SET stage_progress = ?,
         stage1_duration_sec = ?,
         stage2_duration_sec = ?,
         stage3_duration_sec = ?,
         answers_json = ?,
         updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    input.stageProgress ?? existing.stage_progress,
    input.stageDurations?.stage1Sec ?? existing.stage1_duration_sec,
    input.stageDurations?.stage2Sec ?? existing.stage2_duration_sec,
    input.stageDurations?.stage3Sec ?? existing.stage3_duration_sec,
    JSON.stringify(input.answers ?? existing.answers),
    nowIso,
    input.sessionId,
    input.userId
  );

  return getChallengeSessionById(input.sessionId, input.userId);
}

/**
 * Safe, auditable technical refund:
 * - Only allowed when the session belongs to the user AND encountered a verified technical evaluation failure.
 * - Strictly idempotent: checks existing refund transaction so double-refund is impossible.
 * - Never exceeds maxEnergy.
 */
export function refundChallengeSessionEnergy(input: {
  sessionId: string;
  userId: string;
  reason?: string;
}):
  | { ok: true; refunded: boolean; energy: UserEnergyState }
  | { ok: false; error: string } {
  const db = getDb();
  const config = getEnergyConfig();
  const nowIso = new Date().toISOString();

  db.exec("BEGIN IMMEDIATE");
  try {
    const sessionRow = db
      .prepare(
        "SELECT * FROM challenge_sessions WHERE id = ? AND user_id = ? LIMIT 1"
      )
      .get(input.sessionId, input.userId) as Record<string, unknown> | undefined;

    if (!sessionRow) {
      db.exec("ROLLBACK");
      return { ok: false, error: "Challenge session tidak ditemukan." };
    }

    // Already refunded -> strictly idempotent
    const existingRefund = db
      .prepare(
        `SELECT id FROM energy_transactions
         WHERE challenge_session_id = ? AND transaction_type = 'refund'
         LIMIT 1`
      )
      .get(input.sessionId) as { id: string } | undefined;

    if (existingRefund || sessionRow.session_status === "failed_refunded") {
      const energy = syncUserEnergyInTx(db, input.userId, config);
      db.exec("COMMIT");
      return { ok: true, refunded: false, energy };
    }

    // Only refund on verified technical failure, NEVER for voluntary exit or completed sessions
    if (
      sessionRow.session_status !== "active" ||
      sessionRow.evaluation_status !== "failed"
    ) {
      db.exec("ROLLBACK");
      return {
        ok: false,
        error:
          "Refund energi hanya tersedia jika terjadi kendala teknis saat evaluasi challenge.",
      };
    }

    const energyBefore = syncUserEnergyInTx(db, input.userId, config);
    const refundAmount = Math.min(
      config.challengeCost,
      Math.max(0, config.maxEnergy - energyBefore.currentEnergy)
    );
    const nextEnergy = Math.min(
      config.maxEnergy,
      energyBefore.currentEnergy + refundAmount
    );

    db.prepare(
      `UPDATE user_energy
       SET current_energy = ?,
           last_recovery_at = ?,
           next_recovery_at = ?,
           updated_at = ?
       WHERE user_id = ?`
    ).run(
      nextEnergy,
      nextEnergy >= config.maxEnergy ? nowIso : energyBefore.lastRecoveryAt,
      nextEnergy >= config.maxEnergy ? null : energyBefore.nextRecoveryAt,
      nowIso,
      input.userId
    );

    db.prepare(
      `INSERT INTO energy_transactions (
        id, user_id, challenge_session_id, transaction_type, energy_amount, reason, created_at
      ) VALUES (?, ?, ?, 'refund', ?, ?, ?)`
    ).run(
      `etx_${crypto.randomUUID().slice(0, 12)}`,
      input.userId,
      input.sessionId,
      refundAmount,
      input.reason || "Technical evaluation failure refund",
      nowIso
    );

    db.prepare(
      `UPDATE challenge_sessions
       SET session_status = 'failed_refunded', updated_at = ?
       WHERE id = ?`
    ).run(nowIso, input.sessionId);

    const energyAfter = syncUserEnergyInTx(db, input.userId, config);
    db.exec("COMMIT");
    return { ok: true, refunded: true, energy: energyAfter };
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

// ============================================================================
// ADMIN ASSESSMENT CONFIGURATION & AI RESULTS (Parts A, B, C, E, I)
// ============================================================================

export function getContentAssessmentConfig(
  contentId: string
): ContentAssessmentConfig {
  const db = getDb();
  const row = db
    .prepare("SELECT config_json FROM assessment_configs WHERE content_id = ? LIMIT 1")
    .get(contentId) as { config_json: string } | undefined;

  if (row) {
    const parsed = safeParseJson<ContentAssessmentConfig | null>(
      row.config_json,
      null
    );
    if (parsed && Array.isArray(parsed.questions) && parsed.rubrics) {
      return parsed;
    }
  }

  const content = getContentById(contentId, false);
  return buildDefaultAssessmentConfig(
    content ? { title: content.title, context: content.context } : undefined
  );
}

export function saveContentAssessmentConfig(
  contentId: string,
  config: ContentAssessmentConfig,
  adminUserId: string
): ContentAssessmentConfig {
  const db = getDb();
  const nowIso = new Date().toISOString();

  db.prepare(
    `INSERT INTO assessment_configs (content_id, config_json, updated_by, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(content_id) DO UPDATE SET
       config_json = excluded.config_json,
       updated_by = excluded.updated_by,
       updated_at = excluded.updated_at`
  ).run(contentId, JSON.stringify(config), adminUserId, nowIso);

  return config;
}

export function getSessionAssessmentResults(
  sessionId: string
): CompetencyAssessmentResult[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM assessment_results WHERE session_id = ?")
    .all(sessionId) as Record<string, unknown>[];

  return rows.map((r) => ({
    competency: String(r.competency) as LearningMapId,
    score: Number(r.final_score || 0),
    criteria: safeParseJson<CriterionEvaluationItem[]>(r.component_scores_json, []),
    feedback: String(r.feedback || ""),
    articulationEvaluated: Boolean(r.articulation_evaluated),
  }));
}

/**
 * Atomic lock before invoking external AI APIs:
 * - Blocks concurrent duplicate evaluations (`processing` -> 409)
 * - Short-circuits already completed evaluations (`completed` -> return cached!)
 */
export function claimSessionForEvaluation(input: {
  sessionId: string;
  userId: string;
  idempotencyKey: string;
  stageDurations: { stage1Sec: number; stage2Sec: number; stage3Sec: number };
  answers: ChallengeSessionRecord["answers"];
  audioDurationSec: number;
  audioMeta?: Record<string, unknown>;
}):
  | { state: "claimed"; session: ChallengeSessionRecord }
  | { state: "already_completed"; session: ChallengeSessionRecord }
  | { state: "already_processing" }
  | { state: "not_found" } {
  const db = getDb();
  const nowIso = new Date().toISOString();

  db.exec("BEGIN IMMEDIATE");
  try {
    const row = db
      .prepare(
        "SELECT * FROM challenge_sessions WHERE id = ? AND user_id = ? LIMIT 1"
      )
      .get(input.sessionId, input.userId) as Record<string, unknown> | undefined;

    if (!row) {
      db.exec("ROLLBACK");
      return { state: "not_found" };
    }

    const evalStatus = String(row.evaluation_status || "pending");
    if (evalStatus === "completed") {
      db.exec("COMMIT");
      return { state: "already_completed", session: mapChallengeSessionRow(row) };
    }

    if (evalStatus === "processing") {
      // Allow reclaiming only if stale (> 90 seconds stuck in processing)
      const updatedMs = Date.parse(String(row.updated_at || ""));
      if (Number.isFinite(updatedMs) && Date.now() - updatedMs < 90_000) {
        db.exec("COMMIT");
        return { state: "already_processing" };
      }
    }

    db.prepare(
      `UPDATE challenge_sessions
       SET evaluation_status = 'processing',
           evaluation_error = NULL,
           evaluation_idempotency_key = COALESCE(evaluation_idempotency_key, ?),
           stage_progress = 3,
           stage1_duration_sec = ?,
           stage2_duration_sec = ?,
           stage3_duration_sec = ?,
           answers_json = ?,
           audio_duration_sec = ?,
           audio_meta_json = ?,
           updated_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      input.idempotencyKey,
      input.stageDurations.stage1Sec,
      input.stageDurations.stage2Sec,
      input.stageDurations.stage3Sec,
      JSON.stringify(input.answers),
      input.audioDurationSec,
      JSON.stringify(input.audioMeta || {}),
      nowIso,
      input.sessionId,
      input.userId
    );

    const updated = db
      .prepare("SELECT * FROM challenge_sessions WHERE id = ?")
      .get(input.sessionId) as Record<string, unknown>;

    db.exec("COMMIT");
    return { state: "claimed", session: mapChallengeSessionRow(updated) };
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function markSessionEvaluationFailed(input: {
  sessionId: string;
  userId: string;
  errorMessage: string;
}): void {
  const db = getDb();
  const nowIso = new Date().toISOString();
  db.prepare(
    `UPDATE challenge_sessions
     SET evaluation_status = 'failed',
         evaluation_error = ?,
         updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(input.errorMessage.slice(0, 500), nowIso, input.sessionId, input.userId);
}

export function persistAssessmentResultsAndComplete(input: {
  sessionId: string;
  userId: string;
  challengeId: string;
  nodeId?: string;
  mapId?: LearningMapId;
  selectedLevel: MainUserLevel;
  stageDurations: { stage1Sec: number; stage2Sec: number; stage3Sec: number };
  answers: ChallengeSessionRecord["answers"];
  recordingDurationSec: number;
  transcript: string;
  modelUsed: string;
  results: CompetencyAssessmentResult[];
  tokenUsage: { promptTokens: number; outputTokens: number; totalTokens: number };
}): ChallengeCompletionResult & {
  assessmentResults: CompetencyAssessmentResult[];
  transcript: string;
  tokenUsage: { promptTokens: number; outputTokens: number; totalTokens: number };
  energy: UserEnergyState;
} {
  const db = getDb();
  const nowIso = new Date().toISOString();

  const byMap = new Map<LearningMapId, CompetencyAssessmentResult>();
  for (const r of input.results) {
    byMap.set(r.competency, r);
  }

  const up = byMap.get("understanding-problems");
  const ap = byMap.get("analyzing-perspectives");
  const sp = byMap.get("speaking");
  if (!up || !ap || !sp) {
    throw new Error("Hasil evaluasi AI tidak lengkap untuk ketiga kompetensi.");
  }

  // Save structured assessment_results and mark session completed
  db.exec("BEGIN IMMEDIATE");
  try {
    const insertResult = db.prepare(
      `INSERT INTO assessment_results (
        id, session_id, user_id, challenge_id, competency,
        component_scores_json, final_score, feedback,
        evaluation_status, evaluation_source, model_used,
        articulation_evaluated, prompt_tokens, output_tokens, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'completed', 'ai_assessment', ?, ?, ?, ?, ?)
      ON CONFLICT(session_id, competency) DO UPDATE SET
        component_scores_json = excluded.component_scores_json,
        final_score = excluded.final_score,
        feedback = excluded.feedback,
        model_used = excluded.model_used,
        articulation_evaluated = excluded.articulation_evaluated`
    );

    for (const res of [up, ap, sp]) {
      insertResult.run(
        `asr_${crypto.randomUUID().slice(0, 12)}`,
        input.sessionId,
        input.userId,
        input.challengeId,
        res.competency,
        JSON.stringify(res.criteria),
        res.score,
        res.feedback,
        input.modelUsed,
        res.articulationEvaluated ? 1 : 0,
        Math.round(input.tokenUsage.promptTokens / 3),
        Math.round(input.tokenUsage.outputTokens / 3),
        nowIso
      );
    }

    db.prepare(
      `UPDATE challenge_sessions
       SET session_status = 'completed',
           evaluation_status = 'completed',
           evaluation_error = NULL,
           transcript = ?,
           token_usage_json = ?,
           completed_at = ?,
           updated_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      input.transcript,
      JSON.stringify(input.tokenUsage),
      nowIso,
      nowIso,
      input.sessionId,
      input.userId
    );

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  // Award independent XP, update Level Progression & Learning Maps atomically (strictly idempotent via sessionId!)
  const completion = completeChallengeAndAwardXp({
    userId: input.userId,
    challengeId: input.challengeId,
    attemptToken: `session_${input.sessionId}`,
    nodeId: input.nodeId,
    mapId: input.mapId,
    selectedLevel: input.selectedLevel,
    stageDurations: input.stageDurations,
    answers: input.answers,
    recordingDurationSec: input.recordingDurationSec,
    aiAssessment: {
      understandingScore: up.score,
      analyzingScore: ap.score,
      speakingScore: sp.score,
      providerModel: input.modelUsed,
    },
  });

  const energy = getUserEnergyState(input.userId);

  return {
    ...completion,
    assessmentResults: [up, ap, sp],
    transcript: input.transcript,
    tokenUsage: input.tokenUsage,
    energy,
  };
}
