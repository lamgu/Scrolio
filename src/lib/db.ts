import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createAsyncDatabase, type AsyncDatabase } from "./db-client";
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
  TutorialStatus,
  UserTutorialState,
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
import {
  computeRankReadiness,
  getNextRankConfig,
  getRankConfig,
  type LeaderboardEntry,
  type RankId,
  type RankReadinessSnapshot,
} from "./rank-config";
import {
  buildDefaultScoringConfiguration,
  type ScoringConfigStatus,
  type ScoringConfigurationPayload,
  type ScoringConfigurationRecord,
} from "./scoring-config";
import {
  DEFAULT_DAILY_QUEST_TEMPLATES,
  DEFAULT_DAILY_QUEST_TIMEZONE,
  buildEqualXpForAllDistribution,
  getDailyPeriodInfo,
  getTotalXpForAllReward,
  isTemplateActiveForPeriod,
  isValidTimeZone,
  rollRandomMapXpQuest,
  type DailyQuestPeriodPayload,
  type DailyQuestRewardGrant,
  type DailyQuestSettings,
  type DailyQuestTemplate,
  type QuestAccentColor,
  type QuestActivityType,
  type QuestTemplateStatus,
  type UserDailyQuestStatus,
  type UserQuestProgressState,
} from "./daily-quests";

import {
  buildCurrentWeekDays,
  buildGuestStreakState,
  computeStreakFromDates,
  type StreakUpdateResult,
  type UserStreakState,
} from "./streak";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "scrolio.db");
const SCHEMA_VERSION = 17;

declare global {
  // eslint-disable-next-line no-var
  var __scrolioDb: AsyncDatabase | undefined;
  // eslint-disable-next-line no-var
  var __scrolioSchemaVersion: number | undefined;
  // eslint-disable-next-line no-var
  var __scrolioInitPromise: Promise<AsyncDatabase> | undefined;
}

async function runMigrations(db: AsyncDatabase) {
  const cols = await db.prepare("PRAGMA table_info(contents)").all() as {
    name: string;
  }[];
  const colNames = new Set(cols.map((c) => c.name));

  if (!colNames.has("sort_order")) {
    await db.exec("ALTER TABLE contents ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 1;");
  }

  if (!colNames.has("created_by")) {
    await db.exec("ALTER TABLE contents ADD COLUMN created_by TEXT;");
    // Remove legacy auto-seeded dummy rows so feed only contains genuine admin-inputted items
    await db.exec(
      "DELETE FROM contents WHERE created_by IS NULL AND id IN ('cnt_01', 'cnt_02', 'cnt_03', 'cnt_04_draft');"
    );
  }

  await db.exec(
    "CREATE INDEX IF NOT EXISTS idx_contents_status_sort ON contents(status, sort_order ASC, created_at DESC);"
  );

  const userCols = await db.prepare("PRAGMA table_info(users)").all() as {
    name: string;
  }[];
  const userColNames = new Set(userCols.map((c) => c.name));
  if (!userColNames.has("onboarding_completed")) {
    await db.exec(
      "ALTER TABLE users ADD COLUMN onboarding_completed INTEGER NOT NULL DEFAULT 0;"
    );
    await db.exec(
      "UPDATE users SET onboarding_completed = 1 WHERE id IN ('usr_maya_01', 'usr_admin_01', 'usr_super_01');"
    );
  }

  if (!userColNames.has("discovery_source")) {
    await db.exec("ALTER TABLE users ADD COLUMN discovery_source TEXT;");
  }

  if (!userColNames.has("preferred_language")) {
    await db.exec(
      "ALTER TABLE users ADD COLUMN preferred_language TEXT NOT NULL DEFAULT 'id';"
    );
  }

  if (!userColNames.has("favorite_social_media")) {
    await db.exec("ALTER TABLE users ADD COLUMN favorite_social_media TEXT;");
  }

  if (!userColNames.has("daily_social_media_duration")) {
    await db.exec("ALTER TABLE users ADD COLUMN daily_social_media_duration TEXT;");
  }

  if (!userColNames.has("gender")) {
    await db.exec("ALTER TABLE users ADD COLUMN gender TEXT;");
  }

  if (!userColNames.has("birth_year")) {
    await db.exec("ALTER TABLE users ADD COLUMN birth_year INTEGER;");
  }

  if (!userColNames.has("email_verified")) {
    await db.exec(
      "ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0;"
    );
  }

  if (!userColNames.has("is_active")) {
    await db.exec(
      "ALTER TABLE users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1;"
    );
  }

  await db.exec(`
    CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id TEXT PRIMARY KEY,
      admin_id TEXT NOT NULL,
      admin_name TEXT NOT NULL,
      admin_email TEXT NOT NULL,
      action TEXT NOT NULL,
      target_user_id TEXT NOT NULL,
      target_user_email TEXT NOT NULL,
      target_user_name TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('success', 'denied', 'error')),
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at
      ON admin_audit_logs(created_at DESC);

    CREATE TABLE IF NOT EXISTS user_tutorials (
      user_id TEXT PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'skipped', 'completed')),
      current_step INTEGER NOT NULL DEFAULT 0,
      started_at TEXT,
      completed_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS email_verification_codes (
      email TEXT PRIMARY KEY,
      code_hash TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      display_name TEXT,
      gender TEXT,
      birth_year INTEGER,
      attempts INTEGER NOT NULL DEFAULT 0,
      last_sent_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_reset_codes (
      email TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      code_hash TEXT,
      reset_token_hash TEXT,
      attempts INTEGER NOT NULL DEFAULT 0,
      last_sent_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      reset_token_expires_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  if (!userColNames.has("longest_streak")) {
    await db.exec("ALTER TABLE users ADD COLUMN longest_streak INTEGER NOT NULL DEFAULT 0;");
  }

  if (!userColNames.has("last_streak_date")) {
    await db.exec("ALTER TABLE users ADD COLUMN last_streak_date TEXT;");
  }

  // Additive migration: link each historical assessment_results row to the exact Scoring Configuration version used
  const arCols = await db.prepare("PRAGMA table_info(assessment_results)").all() as {
    name: string;
  }[];
  if (arCols.length > 0) {
    const arColNames = new Set(arCols.map((c) => c.name));
    if (!arColNames.has("scoring_config_version_id")) {
      await db.exec(
        "ALTER TABLE assessment_results ADD COLUMN scoring_config_version_id TEXT;"
      );
    }
    if (!arColNames.has("scoring_config_version_number")) {
      await db.exec(
        "ALTER TABLE assessment_results ADD COLUMN scoring_config_version_number INTEGER;"
      );
    }
  }

  // Safe migration: upgrade xp_transactions to support source ('challenge_completion' | 'daily_quest') & reference_id
  const xpTxCols = await db.prepare("PRAGMA table_info(xp_transactions)").all() as {
    name: string;
  }[];
  if (xpTxCols.length > 0) {
    const xpTxColNames = new Set(xpTxCols.map((c) => c.name));
    if (!xpTxColNames.has("source") || !xpTxColNames.has("reference_id")) {
      await db.exec("PRAGMA foreign_keys = OFF;");
      await db.exec("BEGIN;");
      try {
        await db.exec(`
          CREATE TABLE xp_transactions_new (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            challenge_history_id TEXT,
            challenge_id TEXT NOT NULL DEFAULT '',
            map_id TEXT NOT NULL CHECK (map_id IN ('understanding-problems', 'analyzing-perspectives', 'speaking')),
            xp_earned INTEGER NOT NULL DEFAULT 0,
            source TEXT NOT NULL DEFAULT 'challenge_completion' CHECK (source IN ('challenge_completion', 'daily_quest')),
            reference_id TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (challenge_history_id) REFERENCES challenge_history(id) ON DELETE CASCADE,
            UNIQUE (user_id, source, reference_id, map_id)
          );
          INSERT OR IGNORE INTO xp_transactions_new (
            id, user_id, challenge_history_id, challenge_id, map_id,
            xp_earned, source, reference_id, created_at
          )
          SELECT
            id, user_id, challenge_history_id, challenge_id, map_id,
            xp_earned, 'challenge_completion', challenge_history_id, created_at
          FROM xp_transactions;
          DROP TABLE xp_transactions;
          ALTER TABLE xp_transactions_new RENAME TO xp_transactions;
          CREATE INDEX IF NOT EXISTS idx_xp_transactions_user_map
            ON xp_transactions(user_id, map_id, created_at DESC);
          CREATE INDEX IF NOT EXISTS idx_xp_transactions_source
            ON xp_transactions(user_id, source, created_at DESC);
        `);
        await db.exec("COMMIT;");
      } catch (err) {
        await db.exec("ROLLBACK;");
        throw err;
      } finally {
        await db.exec("PRAGMA foreign_keys = ON;");
      }
    }
    await db.exec(
      "CREATE INDEX IF NOT EXISTS idx_xp_transactions_source ON xp_transactions(user_id, source, created_at DESC);"
    );
  }

  // Safe migration: upgrade daily_quest_templates CHECK constraint to include 'earn_random_map_xp'
  // and replace system-seeded 'dq_complete_3_feeds' with 'dq_random_map_xp'
  const dqtDef = await db
    .prepare(
      "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'daily_quest_templates'"
    )
    .get() as { sql?: string } | undefined;
  if (dqtDef?.sql && !dqtDef.sql.includes("'earn_random_map_xp'")) {
    await db.exec("PRAGMA foreign_keys = OFF;");
    await db.exec("BEGIN;");
    try {
      await db.exec(`
        CREATE TABLE daily_quest_templates_new (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          description TEXT NOT NULL,
          activity_type TEXT NOT NULL DEFAULT 'complete_challenges' CHECK (activity_type IN ('complete_challenges', 'earn_random_map_xp')),
          target_count INTEGER NOT NULL CHECK (target_count >= 1),
          reward_xp_per_map INTEGER NOT NULL CHECK (reward_xp_per_map >= 1),
          accent TEXT NOT NULL DEFAULT 'indigo' CHECK (accent IN ('indigo', 'coral', 'yellow', 'mint')),
          sort_order INTEGER NOT NULL DEFAULT 1,
          status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'disabled')),
          start_date TEXT,
          end_date TEXT,
          created_by TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        INSERT INTO daily_quest_templates_new
        SELECT * FROM daily_quest_templates;
        DROP TABLE daily_quest_templates;
        ALTER TABLE daily_quest_templates_new RENAME TO daily_quest_templates;
        CREATE INDEX IF NOT EXISTS idx_dq_templates_status_sort
          ON daily_quest_templates(status, sort_order ASC);
      `);
      await db.exec("COMMIT;");
    } catch (err) {
      await db.exec("ROLLBACK;");
      throw err;
    } finally {
      await db.exec("PRAGMA foreign_keys = ON;");
    }
  }

  // Upgrade default system quest #2 from Complete 3 Feeds -> Earn Random Map EXP
  const oldSysQuest = await db
    .prepare(
      "SELECT id FROM daily_quest_templates WHERE id = 'dq_complete_3_feeds' AND created_by = 'system' LIMIT 1"
    )
    .get() as { id: string } | undefined;
  if (oldSysQuest) {
    const nowIso = new Date().toISOString();
    await db.prepare(
      `UPDATE daily_quest_templates
       SET id = 'dq_random_map_xp',
           title = 'Earn Random Map EXP',
           description = 'Earn random EXP in a random Learning Map',
           activity_type = 'earn_random_map_xp',
           target_count = 70,
           reward_xp_per_map = 40,
           updated_at = ?
       WHERE id = 'dq_complete_3_feeds' AND created_by = 'system'`
    ).run(nowIso);
    // Clean up untouched 0-progress snapshots of old quest #2 so users immediately see the new random EXP quest
    await db.prepare(
      "DELETE FROM daily_quest_user_progress WHERE quest_id = 'dq_complete_3_feeds' AND progress_count = 0 AND reward_granted = 0"
    ).run();
  }

  // Additive columns for random-map EXP quests
  const dqpCols = await db
    .prepare("PRAGMA table_info(daily_quest_user_progress)")
    .all() as { name: string }[];
  if (dqpCols.length > 0 && !dqpCols.some((c) => c.name === "target_map_snapshot")) {
    await db.exec("ALTER TABLE daily_quest_user_progress ADD COLUMN target_map_snapshot TEXT;");
  }

  const dqeCols = await db
    .prepare("PRAGMA table_info(daily_quest_progress_events)")
    .all() as { name: string }[];
  if (dqeCols.length > 0 && !dqeCols.some((c) => c.name === "progress_delta")) {
    await db.exec(
      "ALTER TABLE daily_quest_progress_events ADD COLUMN progress_delta INTEGER NOT NULL DEFAULT 1;"
    );
  }

  // Safe migration: switch daily_quest_progress_events UNIQUE constraint from
  // (user_id, quest_id, period_key, challenge_id) -> (user_id, quest_id, period_key, challenge_history_id)
  // so `earn_random_map_xp` quests count EVERY genuine completed challenge attempt that awards real XP,
  // while `complete_challenges` still checks distinct `challenge_id` in code.
  const dqeDef = await db
    .prepare(
      "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'daily_quest_progress_events'"
    )
    .get() as { sql?: string } | undefined;
  if (
    dqeDef?.sql &&
    dqeDef.sql.includes("UNIQUE (user_id, quest_id, period_key, challenge_id)")
  ) {
    await db.exec("PRAGMA foreign_keys = OFF;");
    await db.exec("BEGIN;");
    try {
      await db.exec(`
        CREATE TABLE daily_quest_progress_events_new (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          quest_id TEXT NOT NULL,
          period_key TEXT NOT NULL,
          challenge_id TEXT NOT NULL,
          challenge_history_id TEXT NOT NULL,
          progress_delta INTEGER NOT NULL DEFAULT 1,
          completed_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          UNIQUE (user_id, quest_id, period_key, challenge_history_id)
        );
        INSERT INTO daily_quest_progress_events_new (
          id, user_id, quest_id, period_key, challenge_id, challenge_history_id, progress_delta, completed_at
        )
        SELECT
          id, user_id, quest_id, period_key, challenge_id, challenge_history_id, progress_delta, completed_at
        FROM daily_quest_progress_events;
        DROP TABLE daily_quest_progress_events;
        ALTER TABLE daily_quest_progress_events_new RENAME TO daily_quest_progress_events;
        CREATE INDEX IF NOT EXISTS idx_dq_events_user_period
          ON daily_quest_progress_events(user_id, period_key, quest_id);
      `);
      await db.exec("COMMIT;");
    } catch (err) {
      await db.exec("ROLLBACK;");
      throw err;
    } finally {
      await db.exec("PRAGMA foreign_keys = ON;");
    }

    // Reconcile any unclaimed `earn_random_map_xp` quests whose repeat-feed XP gains were previously skipped
    const dqSettings = await readDailyQuestSettingsFromDb(db);
    const openExpQuests = await db
      .prepare(
        `SELECT * FROM daily_quest_user_progress
         WHERE activity_type_snapshot = 'earn_random_map_xp' AND reward_granted = 0`
      )
      .all() as Record<string, unknown>[];

    for (const qRow of openExpQuests) {
      const userId = String(qRow.user_id);
      const questId = String(qRow.quest_id);
      const periodKey = String(qRow.period_key);
      const target = Math.max(1, Number(qRow.target_count_snapshot || 1));
      const targetMap = String(qRow.target_map_snapshot || "");
      const xpCol =
        targetMap === "understanding-problems"
          ? "xp_understanding"
          : targetMap === "analyzing-perspectives"
          ? "xp_analyzing"
          : targetMap === "speaking"
          ? "xp_speaking"
          : null;
      if (!xpCol) continue;

      const histRows = await db
        .prepare(
          `SELECT id, challenge_id, ${xpCol} AS map_xp, completed_at
           FROM challenge_history
           WHERE user_id = ?`
        )
        .all(userId) as {
        id: string;
        challenge_id: string;
        map_xp: number;
        completed_at: string;
      }[];

      let insertedAny = false;
      for (const h of histRows) {
        const dt = new Date(h.completed_at);
        if (!Number.isFinite(dt.getTime())) continue;
        const hPeriod = getDailyPeriodInfo(dt, dqSettings.timezone).periodKey;
        if (hPeriod !== periodKey) continue;
        const delta = Math.max(0, Math.round(Number(h.map_xp || 0)));
        if (delta <= 0) continue;

        const r = await db
          .prepare(
            `INSERT OR IGNORE INTO daily_quest_progress_events (
              id, user_id, quest_id, period_key, challenge_id, challenge_history_id, progress_delta, completed_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            `dqe_${crypto.randomUUID().slice(0, 12)}`,
            userId,
            questId,
            periodKey,
            h.challenge_id,
            h.id,
            delta,
            h.completed_at
          );
        if (Number(r.changes || 0) > 0) insertedAny = true;
      }

      if (insertedAny) {
        const sumRow = await db
          .prepare(
            `SELECT COALESCE(SUM(progress_delta), 0) AS total_delta
             FROM daily_quest_progress_events
             WHERE user_id = ? AND quest_id = ? AND period_key = ?`
          )
          .get(userId, questId, periodKey) as { total_delta: number };
        const nextProgress = Math.min(target, Number(sumRow?.total_delta || 0));
        const reachedTarget = nextProgress >= target;
        const nextStatus: UserQuestProgressState = reachedTarget
          ? "completed"
          : nextProgress > 0
          ? "in_progress"
          : "not_started";
        const nowIso = new Date().toISOString();
        await db.prepare(
          `UPDATE daily_quest_user_progress
           SET progress_count = ?, status = ?, completed_at = COALESCE(completed_at, ?), updated_at = ?
           WHERE user_id = ? AND quest_id = ? AND period_key = ?`
        ).run(
          nextProgress,
          nextStatus,
          reachedTarget ? nowIso : null,
          nowIso,
          userId,
          questId,
          periodKey
        );
      }
    }
  }

  // Safe migration: drop overly restrictive UNIQUE(user_id, challenge_id, node_scope) on challenge_history
  // while keeping strict per-session idempotency via `attempt_token TEXT NOT NULL UNIQUE`.
  // This prevents re-playing a post on a new session from returning stale historical XP (e.g. old 40/40/40)
  // or skipping Daily Streak ignition on a new day!
  const chDef = await db
    .prepare(
      "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'challenge_history'"
    )
    .get() as { sql?: string } | undefined;
  if (chDef?.sql && chDef.sql.includes("UNIQUE (user_id, challenge_id, node_scope)")) {
    await db.exec("PRAGMA foreign_keys = OFF;");
    await db.exec("BEGIN;");
    try {
      await db.exec(`
        CREATE TABLE challenge_history_new (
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
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        INSERT INTO challenge_history_new
        SELECT * FROM challenge_history;
        DROP TABLE challenge_history;
        ALTER TABLE challenge_history_new RENAME TO challenge_history;
        CREATE INDEX IF NOT EXISTS idx_challenge_history_user_date
          ON challenge_history(user_id, completed_at DESC);
      `);
      await db.exec("COMMIT;");
    } catch (err) {
      await db.exec("ROLLBACK;");
      throw err;
    } finally {
      await db.exec("PRAGMA foreign_keys = ON;");
    }
  }

  // Upgrade users.role CHECK constraint to include 'super_admin' if needed
  const usersTableDef = await db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'")
    .get() as { sql?: string } | undefined;
  if (usersTableDef?.sql && !usersTableDef.sql.includes("'super_admin'")) {
    await db.exec("PRAGMA foreign_keys = OFF;");
    await db.exec("BEGIN;");
    try {
      await db.exec(`
        CREATE TABLE users_new (
          id TEXT PRIMARY KEY,
          username TEXT NOT NULL UNIQUE,
          display_name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          avatar_url TEXT NOT NULL DEFAULT '/images/jupi.svg',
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
      await db.exec("COMMIT;");
    } catch (err) {
      await db.exec("ROLLBACK;");
      throw err;
    } finally {
      await db.exec("PRAGMA foreign_keys = ON;");
    }
  }
}

async function initSchema(db: AsyncDatabase) {
  await db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      avatar_url TEXT NOT NULL DEFAULT '/images/jupi.svg',
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin', 'super_admin')),
      skill_level TEXT NOT NULL DEFAULT 'Beginner' CHECK (skill_level IN ('Beginner', 'Intermediate', 'Advanced')),
      total_xp INTEGER NOT NULL DEFAULT 0,
      current_streak INTEGER NOT NULL DEFAULT 0,
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      preferred_language TEXT NOT NULL DEFAULT 'id',
      gender TEXT,
      birth_year INTEGER,
      email_verified INTEGER NOT NULL DEFAULT 0,
      favorite_social_media TEXT,
      daily_social_media_duration TEXT,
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
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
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
      challenge_history_id TEXT,
      challenge_id TEXT NOT NULL DEFAULT '',
      map_id TEXT NOT NULL CHECK (map_id IN ('understanding-problems', 'analyzing-perspectives', 'speaking')),
      xp_earned INTEGER NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT 'challenge_completion' CHECK (source IN ('challenge_completion', 'daily_quest')),
      reference_id TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (challenge_history_id) REFERENCES challenge_history(id) ON DELETE CASCADE,
      UNIQUE (user_id, source, reference_id, map_id)
    );

    CREATE INDEX IF NOT EXISTS idx_xp_transactions_user_map
      ON xp_transactions(user_id, map_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS daily_quest_templates (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      activity_type TEXT NOT NULL DEFAULT 'complete_challenges' CHECK (activity_type IN ('complete_challenges', 'earn_random_map_xp')),
      target_count INTEGER NOT NULL CHECK (target_count >= 1),
      reward_xp_per_map INTEGER NOT NULL CHECK (reward_xp_per_map >= 1),
      accent TEXT NOT NULL DEFAULT 'indigo' CHECK (accent IN ('indigo', 'coral', 'yellow', 'mint')),
      sort_order INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'disabled')),
      start_date TEXT,
      end_date TEXT,
      created_by TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_dq_templates_status_sort
      ON daily_quest_templates(status, sort_order ASC);

    CREATE TABLE IF NOT EXISTS daily_quest_user_progress (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      quest_id TEXT NOT NULL,
      period_key TEXT NOT NULL,
      timezone TEXT NOT NULL DEFAULT 'Asia/Jakarta',
      title_snapshot TEXT NOT NULL,
      description_snapshot TEXT NOT NULL,
      activity_type_snapshot TEXT NOT NULL DEFAULT 'complete_challenges',
      target_map_snapshot TEXT,
      target_count_snapshot INTEGER NOT NULL,
      reward_xp_per_map_snapshot INTEGER NOT NULL,
      accent_snapshot TEXT NOT NULL DEFAULT 'indigo',
      sort_order_snapshot INTEGER NOT NULL DEFAULT 1,
      progress_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed')),
      reward_granted INTEGER NOT NULL DEFAULT 0,
      reward_idempotency_key TEXT UNIQUE,
      completed_at TEXT,
      reward_granted_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE (user_id, quest_id, period_key)
    );

    CREATE INDEX IF NOT EXISTS idx_dq_user_progress_period
      ON daily_quest_user_progress(user_id, period_key, sort_order_snapshot ASC);

    CREATE TABLE IF NOT EXISTS daily_quest_progress_events (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      quest_id TEXT NOT NULL,
      period_key TEXT NOT NULL,
      challenge_id TEXT NOT NULL,
      challenge_history_id TEXT NOT NULL,
      progress_delta INTEGER NOT NULL DEFAULT 1,
      completed_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE (user_id, quest_id, period_key, challenge_history_id)
    );

    CREATE INDEX IF NOT EXISTS idx_dq_events_user_period
      ON daily_quest_progress_events(user_id, period_key, quest_id);

    CREATE TABLE IF NOT EXISTS daily_quest_reward_transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      quest_id TEXT NOT NULL,
      period_key TEXT NOT NULL,
      idempotency_key TEXT NOT NULL UNIQUE,
      xp_understanding INTEGER NOT NULL DEFAULT 0,
      xp_analyzing INTEGER NOT NULL DEFAULT 0,
      xp_speaking INTEGER NOT NULL DEFAULT 0,
      total_xp INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE (user_id, quest_id, period_key)
    );

    CREATE INDEX IF NOT EXISTS idx_dq_rewards_user_date
      ON daily_quest_reward_transactions(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS user_streak_days (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      activity_date TEXT NOT NULL,
      first_challenge_id TEXT NOT NULL DEFAULT '',
      first_history_id TEXT,
      completed_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE (user_id, activity_date)
    );

    CREATE INDEX IF NOT EXISTS idx_user_streak_days_user_date
      ON user_streak_days(user_id, activity_date DESC);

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
      scoring_config_version_id TEXT,
      scoring_config_version_number INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES challenge_sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE (session_id, competency)
    );

    CREATE INDEX IF NOT EXISTS idx_assessment_results_session
      ON assessment_results(session_id);

    CREATE TABLE IF NOT EXISTS scoring_configuration_versions (
      id TEXT PRIMARY KEY,
      version_number INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
      config_json TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_by TEXT,
      published_by TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      published_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_scoring_config_status
      ON scoring_configuration_versions(status, version_number DESC);

    CREATE TABLE IF NOT EXISTS rank_upgrade_history (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      from_rank TEXT NOT NULL CHECK (from_rank IN ('Beginner', 'Developing', 'Intermediate', 'Advanced', 'Expert')),
      to_rank TEXT NOT NULL CHECK (to_rank IN ('Beginner', 'Developing', 'Intermediate', 'Advanced', 'Expert')),
      xp_understanding INTEGER NOT NULL DEFAULT 0,
      xp_analyzing INTEGER NOT NULL DEFAULT 0,
      xp_speaking INTEGER NOT NULL DEFAULT 0,
      upgraded_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE (user_id, from_rank, to_rank)
    );

    CREATE INDEX IF NOT EXISTS idx_rank_upgrade_history_user
      ON rank_upgrade_history(user_id, upgraded_at DESC);
  `);

  await runMigrations(db);
}

export async function getDb(): Promise<AsyncDatabase> {
  if (
    globalThis.__scrolioDb &&
    globalThis.__scrolioSchemaVersion === SCHEMA_VERSION
  ) {
    return globalThis.__scrolioDb;
  }

  if (!globalThis.__scrolioInitPromise) {
    globalThis.__scrolioInitPromise = (async () => {
      const db = globalThis.__scrolioDb ?? createAsyncDatabase(DB_PATH);
      await initSchema(db);

      const shouldSeed = process.env.SCROLIO_DISABLE_DEV_SEED !== "true";
      if (shouldSeed) {
        await seedDevelopmentData(db);
      }

      globalThis.__scrolioDb = db;
      globalThis.__scrolioSchemaVersion = SCHEMA_VERSION;
      return db;
    })().finally(() => {
      globalThis.__scrolioInitPromise = undefined;
    });
  }

  return globalThis.__scrolioInitPromise;
}

function safeParseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string") return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function normalizeAvatarUrl(raw: unknown): string {
  const val = typeof raw === "string" ? raw.trim() : "";
  if (!val) return "/images/jupi.svg";
  if (val === "/images/Jupi.svg" || val === "/images/scrolio-mascot.png" || val === "/images/mascot-speaking.jpg") {
    return "/images/jupi.svg";
  }
  if (val === "/images/Tilo.svg" || val === "/images/mascot-understanding.jpg") {
    return "/images/tilo.svg";
  }
  if (val === "/images/Bibi.svg" || val === "/images/mascot-perspectives.jpg") {
    return "/images/bibi.svg";
  }
  return val;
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
    avatar_url: normalizeAvatarUrl(row.avatar_url),
    role: normalizeUserRole(row.role),
    skill_level: (progressLevel || String(row.skill_level || "Beginner")) as MainUserLevel,
    total_xp: xpSum,
    current_streak: Number(row.current_streak || 0),
    onboarding_completed: Boolean(row.onboarding_completed),
    preferred_language:
      row.preferred_language === "en" ? "en" : "id",
    gender:
      row.gender === "male" || row.gender === "female" || row.gender === "other"
        ? row.gender
        : null,
    birth_year:
      row.birth_year !== null && row.birth_year !== undefined
        ? Number(row.birth_year)
        : null,
    email_verified: Boolean(row.email_verified),
    favorite_social_media: (() => {
      if (!row.favorite_social_media) return [];
      try {
        const parsed = JSON.parse(String(row.favorite_social_media));
        return Array.isArray(parsed)
          ? (parsed as PublicUser["favorite_social_media"])
          : [];
      } catch {
        return [];
      }
    })(),
    daily_social_media_duration: row.daily_social_media_duration
      ? (String(
          row.daily_social_media_duration
        ) as PublicUser["daily_social_media_duration"])
      : null,
    discovery_source: row.discovery_source
      ? (String(row.discovery_source) as DiscoverySource)
      : null,
    is_active: row.is_active === undefined ? true : Boolean(row.is_active),
    created_at: row.created_at ? String(row.created_at) : undefined,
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

export async function getUserWithPasswordByEmail(email: string): Promise<{
  user: PublicUser;
  password_hash: string;
} | null> {
  const db = await getDb();
  const baseRow = await db
    .prepare("SELECT id FROM users WHERE lower(email) = lower(?) LIMIT 1")
    .get(email.trim()) as { id: string } | undefined;
  if (!baseRow) return null;
  await ensureUserProgress(db, baseRow.id);

  const row = await db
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

export async function getUserByEmail(email: string): Promise<PublicUser | null> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT * FROM users WHERE lower(email) = lower(?) LIMIT 1")
    .get(email.trim()) as Record<string, unknown> | undefined;
  if (!row) return null;
  return mapUserRow(row);
}

export async function getUserById(id: string): Promise<PublicUser | null> {
  const db = await getDb();
  const exists = await db
    .prepare("SELECT id FROM users WHERE id = ? LIMIT 1")
    .get(id) as { id: string } | undefined;
  if (!exists) return null;
  await ensureUserProgress(db, id);

  const row = await db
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

async function buildUniqueUsername(db: AsyncDatabase, email: string): Promise<string> {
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

export async function createUser(input: {
  email: string;
  password_hash: string;
  display_name?: string;
  gender?: PublicUser["gender"];
  birth_year?: number | null;
  email_verified?: boolean;
}): Promise<PublicUser> {
  const db = await getDb();
  const normalizedEmail = input.email.trim().toLowerCase();
  const id = `usr_${crypto.randomUUID().slice(0, 10)}`;
  const username = await buildUniqueUsername(db, normalizedEmail);
  const displayName =
    input.display_name && input.display_name.trim().length > 0
      ? input.display_name.trim()
      : buildDisplayNameFromEmail(normalizedEmail);

  await db.prepare(
    `INSERT INTO users (
      id, username, display_name, email, password_hash,
      avatar_url, role, skill_level, total_xp, current_streak,
      gender, birth_year, email_verified
    ) VALUES (?, ?, ?, ?, ?, ?, 'user', 'Beginner', 0, 0, ?, ?, ?)`
  ).run(
    id,
    username,
    displayName,
    normalizedEmail,
    input.password_hash,
    "/images/jupi.svg",
    input.gender ?? null,
    input.birth_year ?? null,
    input.email_verified ? 1 : 0
  );

  const created = await getUserById(id);
  if (!created) {
    throw new Error("Gagal membaca akun pengguna yang baru dibuat.");
  }
  return created;
}

export interface PendingEmailVerificationRecord {
  email: string;
  code_hash: string;
  password_hash: string;
  display_name: string | null;
  gender: PublicUser["gender"];
  birth_year: number | null;
  attempts: number;
  last_sent_at: string;
  expires_at: string;
  created_at: string;
}

export async function getPendingEmailVerification(
  email: string
): Promise<PendingEmailVerificationRecord | null> {
  const db = await getDb();
  const normalized = email.trim().toLowerCase();
  const row = await db
    .prepare("SELECT * FROM email_verification_codes WHERE email = ? LIMIT 1")
    .get(normalized) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    email: String(row.email),
    code_hash: String(row.code_hash),
    password_hash: String(row.password_hash),
    display_name: row.display_name ? String(row.display_name) : null,
    gender:
      row.gender === "male" || row.gender === "female" || row.gender === "other"
        ? row.gender
        : null,
    birth_year:
      row.birth_year !== null && row.birth_year !== undefined
        ? Number(row.birth_year)
        : null,
    attempts: Number(row.attempts || 0),
    last_sent_at: String(row.last_sent_at),
    expires_at: String(row.expires_at),
    created_at: String(row.created_at),
  };
}

export async function upsertPendingEmailVerification(input: {
  email: string;
  code_hash: string;
  password_hash: string;
  display_name?: string | null;
  gender?: PublicUser["gender"];
  birth_year?: number | null;
  last_sent_at: string;
  expires_at: string;
}): Promise<void> {
  const db = await getDb();
  const normalized = input.email.trim().toLowerCase();
  await db.prepare(
    `INSERT INTO email_verification_codes (
      email, code_hash, password_hash, display_name, gender, birth_year,
      attempts, last_sent_at, expires_at
    ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
    ON CONFLICT(email) DO UPDATE SET
      code_hash = excluded.code_hash,
      password_hash = excluded.password_hash,
      display_name = excluded.display_name,
      gender = excluded.gender,
      birth_year = excluded.birth_year,
      attempts = 0,
      last_sent_at = excluded.last_sent_at,
      expires_at = excluded.expires_at`
  ).run(
    normalized,
    input.code_hash,
    input.password_hash,
    input.display_name ?? null,
    input.gender ?? null,
    input.birth_year ?? null,
    input.last_sent_at,
    input.expires_at
  );
}

export async function incrementPendingEmailVerificationAttempts(email: string): Promise<number> {
  const db = await getDb();
  const normalized = email.trim().toLowerCase();
  await db.prepare(
    "UPDATE email_verification_codes SET attempts = attempts + 1 WHERE email = ?"
  ).run(normalized);
  const row = await db
    .prepare("SELECT attempts FROM email_verification_codes WHERE email = ?")
    .get(normalized) as { attempts?: number } | undefined;
  return Number(row?.attempts || 0);
}

export async function deletePendingEmailVerification(email: string): Promise<void> {
  const db = await getDb();
  const normalized = email.trim().toLowerCase();
  await db.prepare("DELETE FROM email_verification_codes WHERE email = ?").run(
    normalized
  );
}

export interface PasswordResetRecord {
  email: string;
  user_id: string;
  code_hash: string | null;
  reset_token_hash: string | null;
  attempts: number;
  last_sent_at: string;
  expires_at: string;
  reset_token_expires_at: string | null;
  created_at: string;
}

export async function getPasswordResetRecord(
  email: string
): Promise<PasswordResetRecord | null> {
  const db = await getDb();
  const normalized = email.trim().toLowerCase();
  const row = await db
    .prepare("SELECT * FROM password_reset_codes WHERE email = ? LIMIT 1")
    .get(normalized) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    email: String(row.email),
    user_id: String(row.user_id),
    code_hash: row.code_hash ? String(row.code_hash) : null,
    reset_token_hash: row.reset_token_hash
      ? String(row.reset_token_hash)
      : null,
    attempts: Number(row.attempts || 0),
    last_sent_at: String(row.last_sent_at),
    expires_at: String(row.expires_at),
    reset_token_expires_at: row.reset_token_expires_at
      ? String(row.reset_token_expires_at)
      : null,
    created_at: String(row.created_at),
  };
}

export async function upsertPasswordResetCode(input: {
  email: string;
  user_id: string;
  code_hash: string;
  last_sent_at: string;
  expires_at: string;
}): Promise<void> {
  const db = await getDb();
  const normalized = input.email.trim().toLowerCase();
  await db.prepare(
    `INSERT INTO password_reset_codes (
      email, user_id, code_hash, reset_token_hash, attempts,
      last_sent_at, expires_at, reset_token_expires_at
    ) VALUES (?, ?, ?, NULL, 0, ?, ?, NULL)
    ON CONFLICT(email) DO UPDATE SET
      user_id = excluded.user_id,
      code_hash = excluded.code_hash,
      reset_token_hash = NULL,
      attempts = 0,
      last_sent_at = excluded.last_sent_at,
      expires_at = excluded.expires_at,
      reset_token_expires_at = NULL`
  ).run(
    normalized,
    input.user_id,
    input.code_hash,
    input.last_sent_at,
    input.expires_at
  );
}

export async function incrementPasswordResetAttempts(email: string): Promise<number> {
  const db = await getDb();
  const normalized = email.trim().toLowerCase();
  await db.prepare(
    "UPDATE password_reset_codes SET attempts = attempts + 1 WHERE email = ?"
  ).run(normalized);
  const row = await db
    .prepare("SELECT attempts FROM password_reset_codes WHERE email = ?")
    .get(normalized) as { attempts?: number } | undefined;
  return Number(row?.attempts || 0);
}

export async function issuePasswordResetToken(input: {
  email: string;
  reset_token_hash: string;
  reset_token_expires_at: string;
}): Promise<void> {
  const db = await getDb();
  const normalized = input.email.trim().toLowerCase();
  await db.prepare(
    `UPDATE password_reset_codes
     SET code_hash = NULL,
         reset_token_hash = ?,
         reset_token_expires_at = ?,
         attempts = 0
     WHERE email = ?`
  ).run(input.reset_token_hash, input.reset_token_expires_at, normalized);
}

export async function deletePasswordResetRecord(email: string): Promise<void> {
  const db = await getDb();
  const normalized = email.trim().toLowerCase();
  await db.prepare("DELETE FROM password_reset_codes WHERE email = ?").run(
    normalized
  );
}

export async function updateUserPassword(
  userId: string,
  newPasswordHash: string
): Promise<boolean> {
  const db = await getDb();
  const result = await db
    .prepare("UPDATE users SET password_hash = ? WHERE id = ?")
    .run(newPasswordHash, userId);
  return Number(result.changes || 0) > 0;
}

export async function findOrCreateOAuthUser(input: {
  provider: "google";
  email: string;
  display_name?: string;
  avatar_url?: string;
}): Promise<PublicUser> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await getUserByEmail(normalizedEmail);
  if (existing) {
    return existing;
  }

  const db = await getDb();
  const id = `usr_${crypto.randomUUID().slice(0, 10)}`;
  const username = await buildUniqueUsername(db, normalizedEmail);
  const displayName =
    input.display_name && input.display_name.trim().length > 0
      ? input.display_name.trim().slice(0, 60)
      : buildDisplayNameFromEmail(normalizedEmail);
  const avatarUrl =
    input.avatar_url && /^https?:\/\//i.test(input.avatar_url)
      ? input.avatar_url.trim()
      : "/images/jupi.svg";
  // 3-part sentinel guarantees verifyPassword() always returns false for OAuth-only accounts
  const oauthPasswordSentinel = `!oauth:${input.provider}:disabled`;

  await db.prepare(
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

  const created = await getUserById(id);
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

export async function updateUserProfile(
  userId: string,
  patch: {
    display_name?: string;
    username?: string;
    avatar_url?: string;
    skill_level?: MainUserLevel;
    onboarding_completed?: boolean;
    preferred_language?: PublicUser["preferred_language"];
    favorite_social_media?: PublicUser["favorite_social_media"];
    daily_social_media_duration?: PublicUser["daily_social_media_duration"];
    discovery_source?: DiscoverySource;
  }
): Promise<PublicUser | null> {
  const db = await getDb();
  const existing = await getUserById(userId);
  if (!existing) return null;

  if (patch.username !== undefined) {
    const normalizedUsername = patch.username.trim().toLowerCase();
    const conflict = await db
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
  const nextPreferredLanguage =
    patch.preferred_language !== undefined
      ? patch.preferred_language
      : existing.preferred_language || "id";
  const nextFavoriteSocialMedia =
    patch.favorite_social_media !== undefined
      ? JSON.stringify(patch.favorite_social_media)
      : existing.favorite_social_media && existing.favorite_social_media.length > 0
      ? JSON.stringify(existing.favorite_social_media)
      : null;
  const nextDailySocialDuration =
    patch.daily_social_media_duration !== undefined
      ? patch.daily_social_media_duration
      : existing.daily_social_media_duration ?? null;
  const nextDiscoverySource =
    patch.discovery_source !== undefined
      ? patch.discovery_source
      : existing.discovery_source ?? null;

  await db.prepare(
    `UPDATE users
     SET display_name = ?,
         username = ?,
         avatar_url = ?,
         skill_level = ?,
         onboarding_completed = ?,
         preferred_language = ?,
         favorite_social_media = ?,
         daily_social_media_duration = ?,
         discovery_source = ?
     WHERE id = ?`
  ).run(
    nextDisplayName,
    nextUsername,
    nextAvatarUrl,
    nextSkillColumn,
    nextOnboarding,
    nextPreferredLanguage,
    nextFavoriteSocialMedia,
    nextDailySocialDuration,
    nextDiscoverySource,
    userId
  );

  if (patch.skill_level !== undefined) {
    await ensureUserProgress(db, userId);
    await db.prepare(
      `UPDATE user_progress
       SET current_level = ?, updated_at = ?
       WHERE user_id = ?`
    ).run(patch.skill_level, new Date().toISOString(), userId);
  }

  return await getUserById(userId);
}

// ============================================================================
// SESSION REVOCATION
// ============================================================================

export async function revokeSession(jti: string, expiresAt: number): Promise<void> {
  if (!jti) return;
  const db = await getDb();
  const now = Math.floor(Date.now() / 1000);
  await db.prepare("DELETE FROM revoked_sessions WHERE expires_at < ?").run(now);
  await db.prepare(
    "INSERT OR REPLACE INTO revoked_sessions (jti, expires_at) VALUES (?, ?)"
  ).run(jti, expiresAt);
}

export async function isSessionRevoked(jti: string | undefined): Promise<boolean> {
  if (!jti) return false;
  const db = await getDb();
  const row = await db
    .prepare("SELECT 1 FROM revoked_sessions WHERE jti = ? LIMIT 1")
    .get(jti);
  return Boolean(row);
}

export async function getDefaultDemoUser(): Promise<PublicUser | null> {
  const db = await getDb();
  const first = await db
    .prepare("SELECT id FROM users WHERE role = 'user' ORDER BY created_at ASC LIMIT 1")
    .get() as { id: string } | undefined;
  if (!first) return null;
  return await getUserById(first.id);
}

export async function getUserQuests(userId: string): Promise<DailyQuestItem[]> {
  const db = await getDb();
  const rows = await db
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

export async function listCategories(): Promise<Category[]> {
  const db = await getDb();
  const rows = await db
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

export async function createCategory(input: { name: string; description?: string }): Promise<Category> {
  const db = await getDb();
  const id = `cat_${crypto.randomUUID().slice(0, 8)}`;
  const slug = input.name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  await db.prepare(
    "INSERT INTO categories (id, name, slug, description) VALUES (?, ?, ?, ?)"
  ).run(id, input.name.trim(), slug || id, (input.description || "").trim());

  const row = await db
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

export async function listContents(filter: ListContentsFilter = {}): Promise<{
  items: ContentItem[];
  total: number;
}> {
  const db = await getDb();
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

  const countRow = await db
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

  const rows = await db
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

export async function getContentById(id: string, requirePublishedAdmin = false): Promise<ContentItem | null> {
  const db = await getDb();
  const joinAndWhere = requirePublishedAdmin
    ? "INNER JOIN users u ON u.id = c.created_by WHERE c.id = ? AND c.status = 'published' AND u.role IN ('admin', 'super_admin')"
    : "LEFT JOIN users u ON u.id = c.created_by WHERE c.id = ?";

  const row = await db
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

export async function getNextSortOrder(): Promise<number> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM contents")
    .get() as Record<string, unknown>;
  return Number(row?.max_order || 0) + 1;
}

export async function createContent(input: {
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
}): Promise<ContentItem> {
  const db = await getDb();
  const id = `cnt_${crypto.randomUUID().slice(0, 10)}`;
  const now = new Date().toISOString();
  const sortOrder = input.sort_order ?? await getNextSortOrder();

  await db.prepare(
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

  const created = await getContentById(id, false);
  if (!created) {
    throw new Error("Gagal membaca konten yang baru dibuat.");
  }
  return created;
}

export async function updateContent(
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
): Promise<ContentItem | null> {
  const existing = await getContentById(id, false);
  if (!existing) return null;

  const db = await getDb();
  const now = new Date().toISOString();

  await db.prepare(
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

  return await getContentById(id, false);
}

export async function reorderContents(orderedIds: string[]): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  const stmt = db.prepare(
    "UPDATE contents SET sort_order = ?, updated_at = ? WHERE id = ?"
  );

  await db.exec("BEGIN");
  try {
    for (let index = 0; index < orderedIds.length; index++) {
      await stmt.run(index + 1, now, orderedIds[index]);
    }
    await db.exec("COMMIT");
  } catch (err) {
    await db.exec("ROLLBACK");
    throw err;
  }
}

export async function deleteContent(id: string): Promise<boolean> {
  const db = await getDb();
  const res = await db.prepare("DELETE FROM contents WHERE id = ?").run(id);
  return Number(res.changes || 0) > 0;
}

export async function getAdminStats(): Promise<AdminStats> {
  const db = await getDb();
  const contentStats = await db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published,
        SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS draft
       FROM contents`
    )
    .get() as Record<string, unknown>;

  const catStats = await db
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
  completedAtOverride?: string; // Server-side override for deterministic midnight boundary testing
}

export interface ChallengeCompletionResult {
  alreadyAwarded: boolean;
  isRetry?: boolean;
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
  completedDailyQuests?: DailyQuestRewardGrant[];
  streakUpdate?: StreakUpdateResult;
}

/**
 * Ensures persistent user_progress & learning_map_progress rows exist for a user
 * without deleting or mutating existing data.
 */
async function ensureUserProgress(db: AsyncDatabase, userId: string): Promise<void> {
  const existing = await db
    .prepare("SELECT user_id FROM user_progress WHERE user_id = ? LIMIT 1")
    .get(userId) as { user_id: string } | undefined;

  if (existing) {
    // Ensure all 3 learning_map_progress rows exist
    const mapCount = await db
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
    await db.prepare(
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
    await db.prepare("UPDATE users SET total_xp = ? WHERE id = ?").run(totalXp, userId);

    // Seed 2 baseline completed challenges for the dev learner so 3-challenge consistency
    // can be tested live on the very next real challenge completion
    if (isDevLearner) {
      const existingHist = await db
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
          await insertHist.run(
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
          await insertTx.run(
            `tx_${h.id}_up`,
            userId,
            h.id,
            h.challengeId,
            "understanding-problems",
            h.xp1,
            h.at
          );
          await insertTx.run(
            `tx_${h.id}_ap`,
            userId,
            h.id,
            h.challengeId,
            "analyzing-perspectives",
            h.xp2,
            h.at
          );
          await insertTx.run(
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
    await db.prepare(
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

async function getRecentScoresByMap(
  db: AsyncDatabase,
  userId: string
): Promise<Record<LearningMapId, number[]>> {
  const rows = await db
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
      .filter((n) => Number.isFinite(n) && n >= 0),
    "analyzing-perspectives": rows
      .map((r) => Number(r.score_analyzing))
      .filter((n) => Number.isFinite(n) && n >= 0),
    speaking: rows
      .map((r) => Number(r.score_speaking))
      .filter((n) => Number.isFinite(n) && n >= 0),
  };
}

export async function getUserProgressSnapshot(userId: string): Promise<UserProgressSnapshot> {
  const db = await getDb();
  await ensureUserProgress(db, userId);

  const progRow = await db
    .prepare("SELECT * FROM user_progress WHERE user_id = ? LIMIT 1")
    .get(userId) as Record<string, unknown>;

  const currentLevel = String(progRow.current_level || "Beginner") as MainUserLevel;
  const xpByMap: Record<LearningMapId, number> = {
    "understanding-problems": Number(progRow.xp_understanding || 0),
    "analyzing-perspectives": Number(progRow.xp_analyzing || 0),
    speaking: Number(progRow.xp_speaking || 0),
  };

  const recentScoresByMap = await getRecentScoresByMap(db, userId);
  const levelEvaluation = evaluateLevelProgression({
    currentLevel,
    xpByMap,
    recentScoresByMap,
  });

  const mapRows = await db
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

  const countRow = await db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM challenge_history WHERE user_id = ? AND status = 'completed'"
    )
    .get(userId) as { cnt: number };

  const publishedContentRows = await db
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
export async function completeChallengeAndAwardXp(
  input: CompleteChallengeInput
): Promise<ChallengeCompletionResult> {
  const db = await getDb();
  await ensureUserProgress(db, input.userId);

  const nodeScope = input.nodeId ? `node:${input.nodeId}` : "discover";

  await db.exec("BEGIN IMMEDIATE");
  try {
    // 1. Strict per-session idempotency guard via attempt_token:
    //    Prevents duplicate XP on refresh/replay of the SAME session, while allowing fresh sessions
    //    on any post to record real AI scores, XP, Daily Quests (deduped per day/post), and Daily Streak!
    const existingRow = await db
      .prepare(
        `SELECT * FROM challenge_history
         WHERE attempt_token = ?
         LIMIT 1`
      )
      .get(input.attemptToken) as Record<string, unknown> | undefined;

    if (existingRow) {
      await db.exec("COMMIT");
      const snapshot = await getUserProgressSnapshot(input.userId);
      const streakNow = await getUserStreakState(input.userId);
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
        isRetry:
          earned["understanding-problems"] +
            earned["analyzing-perspectives"] +
            earned.speaking ===
          0,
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
        completedDailyQuests: [],
        streakUpdate: {
          litNow: false,
          previousStreak: streakNow.currentStreak,
          currentStreak: streakNow.currentStreak,
          longestStreak: streakNow.longestStreak,
          activityDate: streakNow.todayKey,
          weekDays: streakNow.weekDays,
        },
      };
    }

    // 2. Check if user has ALREADY completed this challenge before -> Retry Mode (AI Score only, 0 EXP!)
    const priorCompleted = await db
      .prepare(
        `SELECT id FROM challenge_history
         WHERE user_id = ? AND challenge_id = ? AND status = 'completed'
         LIMIT 1`
      )
      .get(input.userId, input.challengeId) as { id?: string } | undefined;
    const isRetryNoXp = Boolean(priorCompleted);

    // 3. Load current user_progress inside lock
    const progRow = await db
      .prepare("SELECT * FROM user_progress WHERE user_id = ? LIMIT 1")
      .get(input.userId) as Record<string, unknown>;

    const levelBefore = String(progRow.current_level || "Beginner") as MainUserLevel;
    const xpBefore: Record<LearningMapId, number> = {
      "understanding-problems": Number(progRow.xp_understanding || 0),
      "analyzing-perspectives": Number(progRow.xp_analyzing || 0),
      speaking: Number(progRow.xp_speaking || 0),
    };

    // 4. Evaluate scores & independent XP rewards (Strictly 0 XP on Retry — AI scoring & feedback only!)
    const evalResult = challengeEvaluationService.evaluate({
      userLevel: levelBefore,
      selectedLevel: input.selectedLevel,
      answers: input.answers,
      recordingDurationSec: input.recordingDurationSec,
      stageDurations: input.stageDurations,
      aiAssessment: input.aiAssessment,
    });

    const awardedXp: Record<LearningMapId, number> = isRetryNoXp
      ? {
          "understanding-problems": 0,
          "analyzing-perspectives": 0,
          speaking: 0,
        }
      : evalResult.xpRewards;

    const xpAfter: Record<LearningMapId, number> = {
      "understanding-problems":
        xpBefore["understanding-problems"] + awardedXp["understanding-problems"],
      "analyzing-perspectives":
        xpBefore["analyzing-perspectives"] + awardedXp["analyzing-perspectives"],
      speaking: xpBefore.speaking + awardedXp.speaking,
    };

    const now = input.completedAtOverride || new Date().toISOString();
    const historyId = `hist_${crypto.randomUUID().slice(0, 12)}`;

    // 5. Insert challenge_history with real AI scores (and 0 XP when retrying)
    await db.prepare(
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
      awardedXp["understanding-problems"],
      awardedXp["analyzing-perspectives"],
      awardedXp.speaking,
      evalResult.evaluationSource,
      levelBefore,
      levelBefore,
      now
    );

    // 6. Insert traceable XP transactions ONLY when XP > 0 (never on Retry)
    if (!isRetryNoXp) {
      const insertTx = db.prepare(
        `INSERT INTO xp_transactions (
          id, user_id, challenge_history_id, challenge_id, map_id,
          xp_earned, source, reference_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'challenge_completion', ?, ?)`
      );
      for (const mapId of LEARNING_MAP_IDS) {
        if (awardedXp[mapId] <= 0) continue;
        await insertTx.run(
          `tx_${crypto.randomUUID().slice(0, 12)}`,
          input.userId,
          historyId,
          input.challengeId,
          mapId,
          awardedXp[mapId],
          historyId,
          now
        );
      }
    }

    // 6. Check 5-level Rank readiness — NEVER auto-upgrade Rank!
    // Users must trigger Rank Upgrade manually via the "Tingkatkan Rank" -> "Naik Rank" flow.
    const recentScores = await getRecentScoresByMap(db, input.userId);
    const postEval = evaluateLevelProgression({
      currentLevel: levelBefore,
      xpByMap: xpAfter,
      recentScoresByMap: recentScores,
    });

    const levelAfter: MainUserLevel = levelBefore;
    const leveledUp = false;
    const finalLevelEval = postEval;

    // 7. Persist updated user_progress and sync users.total_xp
    await db.prepare(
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
    await db.prepare("UPDATE users SET total_xp = ? WHERE id = ?").run(
      newTotalXp,
      input.userId
    );

    // 8. Advance Learning Map node progress across the 3 independent maps
    for (const mapId of LEARNING_MAP_IDS) {
      const mapRow = await db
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

      await db.prepare(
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

    // 9. Advance Daily Quests atomically using server completion timestamp (only for first-time XP completions)
    if (!isRetryNoXp) {
      await advanceDailyQuestsForChallengeCompletionTx(db, {
        userId: input.userId,
        challengeId: input.challengeId,
        historyId,
        xpEarnedByMap: awardedXp,
        completedAtIso: now,
      });
    }

    // 10. Update Daily Streak atomically (only for first-time XP completions)
    const streakUpdate = isRetryNoXp
      ? undefined
      : await recordStreakActivityTx(db, {
          userId: input.userId,
          challengeId: input.challengeId,
          historyId,
          completedAtIso: now,
        });

    await db.exec("COMMIT");

    const snapshot = await getUserProgressSnapshot(input.userId);
    return {
      alreadyAwarded: false,
      isRetry: isRetryNoXp,
      historyId,
      challengeId: input.challengeId,
      stageDurations: {
        stage1Sec: Math.max(1, Math.round(input.stageDurations.stage1Sec)),
        stage2Sec: Math.max(1, Math.round(input.stageDurations.stage2Sec)),
        stage3Sec: Math.max(1, Math.round(input.stageDurations.stage3Sec)),
      },
      scores: evalResult.scores,
      xpEarned: awardedXp,
      xpBefore,
      xpAfter,
      levelBefore,
      levelAfter,
      leveledUp,
      isAiEvaluated: evalResult.isAiEvaluated,
      evaluationSource: evalResult.evaluationSource,
      levelEvaluation: finalLevelEval,
      snapshot,
      completedDailyQuests: [],
      streakUpdate,
    };
  } catch (err) {
    await db.exec("ROLLBACK");
    throw err;
  }
}

export async function listUserChallengeHistory(
  userId: string,
  limit = 20
): Promise<ChallengeHistoryRecord[]> {
  const db = await getDb();
  await ensureUserProgress(db, userId);

  const rows = await db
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

export async function listUserXpTransactions(
  userId: string,
  limit = 30
): Promise<XpTransactionRecord[]> {
  const db = await getDb();
  await ensureUserProgress(db, userId);

  const rows = await db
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
    challenge_history_id: r.challenge_history_id
      ? String(r.challenge_history_id)
      : null,
    challenge_id: String(r.challenge_id || ""),
    map_id: String(r.map_id) as LearningMapId,
    xp_earned: Number(r.xp_earned || 0),
    source:
      r.source === "daily_quest" ? "daily_quest" : "challenge_completion",
    reference_id: r.reference_id ? String(r.reference_id) : undefined,
    created_at: String(r.created_at),
  }));
}

// ============================================================================
// ENERGY CONFIGURATION & SERVER-TIME ENERGY SYSTEM (Part D & I)
// ============================================================================

export async function getEnergyConfig(): Promise<EnergySystemConfig> {
  const db = await getDb();
  const row = await db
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

export async function updateEnergyConfig(
  next: EnergySystemConfig
): Promise<EnergySystemConfig> {
  const db = await getDb();
  const clean: EnergySystemConfig = {
    maxEnergy: Math.max(1, Math.min(20, Math.round(next.maxEnergy))),
    challengeCost: Math.max(1, Math.min(10, Math.round(next.challengeCost))),
    recoveryIntervalMinutes: Math.max(
      1,
      Math.min(1440, Math.round(next.recoveryIntervalMinutes))
    ),
  };
  const now = new Date().toISOString();
  await db.prepare(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES ('energy_config', ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(JSON.stringify(clean), now);

  return clean;
}

async function syncUserEnergyInTx(
  db: AsyncDatabase,
  userId: string,
  config: EnergySystemConfig
): Promise<UserEnergyState> {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  let row = await db
    .prepare("SELECT * FROM user_energy WHERE user_id = ? LIMIT 1")
    .get(userId) as Record<string, unknown> | undefined;

  if (!row) {
    await db.prepare(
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
    await db.prepare(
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
      await db.prepare(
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

export async function getUserEnergyState(userId: string): Promise<UserEnergyState> {
  const db = await getDb();
  const config = await getEnergyConfig();
  await db.exec("BEGIN IMMEDIATE");
  try {
    const state = await syncUserEnergyInTx(db, userId, config);
    await db.exec("COMMIT");
    return state;
  } catch (err) {
    await db.exec("ROLLBACK");
    throw err;
  }
}

export async function listUserEnergyTransactions(
  userId: string,
  limit = 20
): Promise<EnergyTransactionRecord[]> {
  const db = await getDb();
  const rows = await db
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

export async function adjustUserEnergyAdmin(input: {
  userId: string;
  delta: number;
  reason?: string;
}): Promise<UserEnergyState> {
  const db = await getDb();
  const config = await getEnergyConfig();
  const nowIso = new Date().toISOString();

  await db.exec("BEGIN IMMEDIATE");
  try {
    const current = await syncUserEnergyInTx(db, input.userId, config);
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

    await db.prepare(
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
      await db.prepare(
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

    const updated = await syncUserEnergyInTx(db, input.userId, config);
    await db.exec("COMMIT");
    return updated;
  } catch (err) {
    await db.exec("ROLLBACK");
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

const CHALLENGE_TOTAL_MINUTES_BY_LEVEL: Record<string, number> = {
  Beginner: 5,
  Developing: 7,
  Intermediate: 10,
  Advanced: 12,
  Expert: 15,
};

function computeSessionRemainingSeconds(
  startedAtIso: string,
  selectedLevel: string
): { totalDurationSec: number; expiresAtIso: string; remainingSeconds: number } {
  const totalMinutes = CHALLENGE_TOTAL_MINUTES_BY_LEVEL[selectedLevel] ?? 10;
  const totalDurationSec = totalMinutes * 60;
  const parsedStart = Date.parse(startedAtIso);
  const startMs = Number.isNaN(parsedStart) ? Date.now() : parsedStart;
  const expiresAtMs = startMs + totalDurationSec * 1000;
  const remainingSeconds = Math.max(
    0,
    Math.floor((expiresAtMs - Date.now()) / 1000)
  );
  return {
    totalDurationSec,
    expiresAtIso: new Date(expiresAtMs).toISOString(),
    remainingSeconds,
  };
}

export interface PreviousChallengeCompletionSummary {
  attemptCount: number;
  completedAt: string;
  xpEarned: {
    understanding: number;
    analyzing: number;
    speaking: number;
    total: number;
  };
  latestScores: {
    understanding: number;
    analyzing: number;
    speaking: number;
    overall: number;
  };
}

export interface ActiveChallengeHomeSummary {
  sessionId: string;
  challengeId: string;
  title: string;
  creatorName: string;
  selectedLevel: MainUserLevel;
  stageProgress: 1 | 2 | 3;
  totalDurationSec: number;
  startedAt: string;
  expiresAt: string;
  remainingSeconds: number;
}

export async function getUserLatestCompletedChallengeSummary(
  userId: string,
  challengeId: string
): Promise<PreviousChallengeCompletionSummary | null> {
  const db = await getDb();
  const rows = (await db
    .prepare(
      `SELECT id, score_understanding, score_analyzing, score_speaking,
              xp_understanding, xp_analyzing, xp_speaking, completed_at
       FROM challenge_history
       WHERE user_id = ? AND challenge_id = ? AND status = 'completed'
       ORDER BY completed_at DESC`
    )
    .all(userId, challengeId)) as Record<string, unknown>[];

  if (!rows || rows.length === 0) return null;

  const latest = rows[0];
  // Use the XP-awarding row (first/highest XP completion) so the user sees the real EXP they earned
  const xpRow =
    rows.find(
      (r) =>
        Number(r.xp_understanding || 0) +
          Number(r.xp_analyzing || 0) +
          Number(r.xp_speaking || 0) >
        0
    ) ?? latest;

  const xpUnderstanding = Number(xpRow.xp_understanding || 0);
  const xpAnalyzing = Number(xpRow.xp_analyzing || 0);
  const xpSpeaking = Number(xpRow.xp_speaking || 0);

  const scoreUnderstanding = Number(latest.score_understanding || 0);
  const scoreAnalyzing = Number(latest.score_analyzing || 0);
  const scoreSpeaking = Number(latest.score_speaking || 0);
  const overall = Math.round(
    (scoreUnderstanding + scoreAnalyzing + scoreSpeaking) / 3
  );

  return {
    attemptCount: rows.length,
    completedAt: String(latest.completed_at || ""),
    xpEarned: {
      understanding: xpUnderstanding,
      analyzing: xpAnalyzing,
      speaking: xpSpeaking,
      total: xpUnderstanding + xpAnalyzing + xpSpeaking,
    },
    latestScores: {
      understanding: scoreUnderstanding,
      analyzing: scoreAnalyzing,
      speaking: scoreSpeaking,
      overall,
    },
  };
}

export async function getLatestActiveChallengeForHome(
  userId: string
): Promise<ActiveChallengeHomeSummary | null> {
  const db = await getDb();
  const rows = (await db
    .prepare(
      `SELECT cs.id, cs.challenge_id, cs.selected_level, cs.stage_progress,
              cs.started_at, cs.updated_at,
              c.title, c.creator_name
       FROM challenge_sessions cs
       INNER JOIN contents c ON c.id = cs.challenge_id
       WHERE cs.user_id = ?
         AND cs.session_status = 'active'
         AND c.status = 'published'
       ORDER BY cs.updated_at DESC
       LIMIT 5`
    )
    .all(userId)) as Record<string, unknown>[];

  const nowIso = new Date().toISOString();

  for (const row of rows) {
    const level = String(row.selected_level || "Intermediate") as MainUserLevel;
    const startedAt = String(row.started_at || nowIso);
    const timing = computeSessionRemainingSeconds(startedAt, level);

    if (timing.remainingSeconds <= 0) {
      // Auto-close expired challenge sessions so stale pop-ups never appear
      await db
        .prepare(
          `UPDATE challenge_sessions
           SET session_status = 'abandoned', updated_at = ?
           WHERE id = ? AND user_id = ? AND session_status = 'active'`
        )
        .run(nowIso, String(row.id), userId);
      continue;
    }

    const rawStage = Number(row.stage_progress || 1);
    const stageProgress: 1 | 2 | 3 =
      rawStage === 3 ? 3 : rawStage === 2 ? 2 : 1;

    return {
      sessionId: String(row.id),
      challengeId: String(row.challenge_id),
      title: String(row.title || "Tantangan Scrolio"),
      creatorName: String(row.creator_name || "@scrolio"),
      selectedLevel: level,
      stageProgress,
      totalDurationSec: timing.totalDurationSec,
      startedAt,
      expiresAt: timing.expiresAtIso,
      remainingSeconds: timing.remainingSeconds,
    };
  }

  return null;
}

export async function abandonChallengeSession(
  sessionId: string,
  userId: string
): Promise<boolean> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  const res = await db
    .prepare(
      `UPDATE challenge_sessions
       SET session_status = 'abandoned', updated_at = ?
       WHERE id = ? AND user_id = ? AND session_status = 'active'`
    )
    .run(nowIso, sessionId, userId);
  return Number(res.changes || 0) > 0;
}

export async function getActiveChallengeSession(
  userId: string,
  challengeId: string,
  nodeId?: string
): Promise<ChallengeSessionRecord | null> {
  const db = await getDb();
  const nodeScope = nodeId ? `node:${nodeId}` : "discover";
  const row = await db
    .prepare(
      `SELECT * FROM challenge_sessions
       WHERE user_id = ? AND challenge_id = ? AND node_scope = ? AND session_status = 'active'
       ORDER BY started_at DESC
       LIMIT 1`
    )
    .get(userId, challengeId, nodeScope) as Record<string, unknown> | undefined;

  if (!row) return null;

  const session = mapChallengeSessionRow(row);
  const timing = computeSessionRemainingSeconds(
    session.started_at,
    session.selected_level
  );
  if (timing.remainingSeconds <= 0) {
    await db
      .prepare(
        `UPDATE challenge_sessions
         SET session_status = 'abandoned', updated_at = ?
         WHERE id = ? AND user_id = ? AND session_status = 'active'`
      )
      .run(new Date().toISOString(), session.id, userId);
    return null;
  }

  return session;
}

export async function getChallengeSessionById(
  sessionId: string,
  ownerUserId: string
): Promise<ChallengeSessionRecord | null> {
  const db = await getDb();
  const row = await db
    .prepare(
      "SELECT * FROM challenge_sessions WHERE id = ? AND user_id = ? LIMIT 1"
    )
    .get(sessionId, ownerUserId) as Record<string, unknown> | undefined;
  return row ? mapChallengeSessionRow(row) : null;
}

export async function startOrResumeChallengeSession(input: {
  userId: string;
  challengeId: string;
  nodeId?: string;
  selectedLevel: MainUserLevel;
}):
  Promise<| {
      ok: true;
      resumed: boolean;
      session: ChallengeSessionRecord;
      energy: UserEnergyState;
    }
  | {
      ok: false;
      code: "OUT_OF_ENERGY";
      energy: UserEnergyState;
    }> {
  const db = await getDb();
  const config = await getEnergyConfig();
  const nodeScope = input.nodeId ? `node:${input.nodeId}` : "discover";
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  await db.exec("BEGIN IMMEDIATE");
  try {
    // 1. Always sync server-time energy recovery first
    const energyBefore = await syncUserEnergyInTx(db, input.userId, config);

    // 2. If user already has an unfinished active session for this challenge, RESUME with 0 energy cost
    const existing = await db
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
      const mappedExisting = mapChallengeSessionRow(existing);
      const timing = computeSessionRemainingSeconds(
        mappedExisting.started_at,
        mappedExisting.selected_level
      );
      if (timing.remainingSeconds > 0) {
        await db.exec("COMMIT");
        return {
          ok: true,
          resumed: true,
          session: mappedExisting,
          energy: energyBefore,
        };
      }
      // Expired active session -> mark abandoned and create a fresh session below
      await db
        .prepare(
          `UPDATE challenge_sessions
           SET session_status = 'abandoned', updated_at = ?
           WHERE id = ? AND user_id = ? AND session_status = 'active'`
        )
        .run(nowIso, mappedExisting.id, input.userId);
    }

    // 3. Validate sufficient energy before creating a new session
    if (energyBefore.currentEnergy < config.challengeCost) {
      await db.exec("COMMIT");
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

    await db.prepare(
      `UPDATE user_energy
       SET current_energy = ?,
           last_recovery_at = ?,
           next_recovery_at = ?,
           updated_at = ?
       WHERE user_id = ?`
    ).run(nextEnergy, nextLastRecoveryAt, nextRecoveryAt, nowIso, input.userId);

    await db.prepare(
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

    await db.prepare(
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

    const createdRow = await db
      .prepare("SELECT * FROM challenge_sessions WHERE id = ?")
      .get(sessionId) as Record<string, unknown>;
    const energyAfter = await syncUserEnergyInTx(db, input.userId, config);

    await db.exec("COMMIT");

    return {
      ok: true,
      resumed: false,
      session: mapChallengeSessionRow(createdRow),
      energy: energyAfter,
    };
  } catch (err) {
    await db.exec("ROLLBACK");
    throw err;
  }
}

export async function saveChallengeSessionDraft(input: {
  sessionId: string;
  userId: string;
  stageProgress?: 1 | 2 | 3;
  stageDurations?: { stage1Sec: number; stage2Sec: number; stage3Sec: number };
  answers?: ChallengeSessionRecord["answers"];
}): Promise<ChallengeSessionRecord | null> {
  const db = await getDb();
  const existing = await getChallengeSessionById(input.sessionId, input.userId);
  if (!existing || existing.session_status !== "active") return null;

  const nowIso = new Date().toISOString();
  await db.prepare(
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

  return await getChallengeSessionById(input.sessionId, input.userId);
}

/**
 * Safe, auditable technical refund:
 * - Only allowed when the session belongs to the user AND encountered a verified technical evaluation failure.
 * - Strictly idempotent: checks existing refund transaction so double-refund is impossible.
 * - Never exceeds maxEnergy.
 */
export async function refundChallengeSessionEnergy(input: {
  sessionId: string;
  userId: string;
  reason?: string;
}):
  Promise<| { ok: true; refunded: boolean; energy: UserEnergyState }
  | { ok: false; error: string }> {
  const db = await getDb();
  const config = await getEnergyConfig();
  const nowIso = new Date().toISOString();

  await db.exec("BEGIN IMMEDIATE");
  try {
    const sessionRow = await db
      .prepare(
        "SELECT * FROM challenge_sessions WHERE id = ? AND user_id = ? LIMIT 1"
      )
      .get(input.sessionId, input.userId) as Record<string, unknown> | undefined;

    if (!sessionRow) {
      await db.exec("ROLLBACK");
      return { ok: false, error: "Challenge session tidak ditemukan." };
    }

    // Already refunded -> strictly idempotent
    const existingRefund = await db
      .prepare(
        `SELECT id FROM energy_transactions
         WHERE challenge_session_id = ? AND transaction_type = 'refund'
         LIMIT 1`
      )
      .get(input.sessionId) as { id: string } | undefined;

    if (existingRefund || sessionRow.session_status === "failed_refunded") {
      const energy = await syncUserEnergyInTx(db, input.userId, config);
      await db.exec("COMMIT");
      return { ok: true, refunded: false, energy };
    }

    // Only refund on verified technical failure, NEVER for voluntary exit or completed sessions
    if (
      sessionRow.session_status !== "active" ||
      sessionRow.evaluation_status !== "failed"
    ) {
      await db.exec("ROLLBACK");
      return {
        ok: false,
        error:
          "Refund energi hanya tersedia jika terjadi kendala teknis saat evaluasi challenge.",
      };
    }

    const energyBefore = await syncUserEnergyInTx(db, input.userId, config);
    const refundAmount = Math.min(
      config.challengeCost,
      Math.max(0, config.maxEnergy - energyBefore.currentEnergy)
    );
    const nextEnergy = Math.min(
      config.maxEnergy,
      energyBefore.currentEnergy + refundAmount
    );

    await db.prepare(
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

    await db.prepare(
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

    await db.prepare(
      `UPDATE challenge_sessions
       SET session_status = 'failed_refunded', updated_at = ?
       WHERE id = ?`
    ).run(nowIso, input.sessionId);

    const energyAfter = await syncUserEnergyInTx(db, input.userId, config);
    await db.exec("COMMIT");
    return { ok: true, refunded: true, energy: energyAfter };
  } catch (err) {
    await db.exec("ROLLBACK");
    throw err;
  }
}

// ============================================================================
// ADMIN ASSESSMENT CONFIGURATION & AI RESULTS (Parts A, B, C, E, I)
// ============================================================================

export async function getContentAssessmentConfig(
  contentId: string
): Promise<ContentAssessmentConfig> {
  const db = await getDb();
  const row = await db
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

  const content = await getContentById(contentId, false);
  return buildDefaultAssessmentConfig(
    content ? { title: content.title, context: content.context } : undefined
  );
}

export async function saveContentAssessmentConfig(
  contentId: string,
  config: ContentAssessmentConfig,
  adminUserId: string
): Promise<ContentAssessmentConfig> {
  const db = await getDb();
  const nowIso = new Date().toISOString();

  await db.prepare(
    `INSERT INTO assessment_configs (content_id, config_json, updated_by, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(content_id) DO UPDATE SET
       config_json = excluded.config_json,
       updated_by = excluded.updated_by,
       updated_at = excluded.updated_at`
  ).run(contentId, JSON.stringify(config), adminUserId, nowIso);

  return config;
}

export async function getSessionAssessmentResults(
  sessionId: string
): Promise<CompetencyAssessmentResult[]> {
  const db = await getDb();
  const rows = await db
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
export async function claimSessionForEvaluation(input: {
  sessionId: string;
  userId: string;
  idempotencyKey: string;
  stageDurations: { stage1Sec: number; stage2Sec: number; stage3Sec: number };
  answers: ChallengeSessionRecord["answers"];
  audioDurationSec: number;
  audioMeta?: Record<string, unknown>;
}):
  Promise<| { state: "claimed"; session: ChallengeSessionRecord }
  | { state: "already_completed"; session: ChallengeSessionRecord }
  | { state: "already_processing" }
  | { state: "not_found" }> {
  const db = await getDb();
  const nowIso = new Date().toISOString();

  await db.exec("BEGIN IMMEDIATE");
  try {
    const row = await db
      .prepare(
        "SELECT * FROM challenge_sessions WHERE id = ? AND user_id = ? LIMIT 1"
      )
      .get(input.sessionId, input.userId) as Record<string, unknown> | undefined;

    if (!row) {
      await db.exec("ROLLBACK");
      return { state: "not_found" };
    }

    const evalStatus = String(row.evaluation_status || "pending");
    if (evalStatus === "completed") {
      await db.exec("COMMIT");
      return { state: "already_completed", session: mapChallengeSessionRow(row) };
    }

    if (evalStatus === "processing") {
      // Allow reclaiming only if stale (> 90 seconds stuck in processing)
      const updatedMs = Date.parse(String(row.updated_at || ""));
      if (Number.isFinite(updatedMs) && Date.now() - updatedMs < 90_000) {
        await db.exec("COMMIT");
        return { state: "already_processing" };
      }
    }

    await db.prepare(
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

    const updated = await db
      .prepare("SELECT * FROM challenge_sessions WHERE id = ?")
      .get(input.sessionId) as Record<string, unknown>;

    await db.exec("COMMIT");
    return { state: "claimed", session: mapChallengeSessionRow(updated) };
  } catch (err) {
    await db.exec("ROLLBACK");
    throw err;
  }
}

export async function markSessionEvaluationFailed(input: {
  sessionId: string;
  userId: string;
  errorMessage: string;
}): Promise<void> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  await db.prepare(
    `UPDATE challenge_sessions
     SET evaluation_status = 'failed',
         evaluation_error = ?,
         updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(input.errorMessage.slice(0, 500), nowIso, input.sessionId, input.userId);
}

export async function persistAssessmentResultsAndComplete(input: {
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
  scoringConfigVersionId?: string;
  scoringConfigVersionNumber?: number;
  results: CompetencyAssessmentResult[];
  tokenUsage: { promptTokens: number; outputTokens: number; totalTokens: number };
}): Promise<ChallengeCompletionResult & {
  assessmentResults: CompetencyAssessmentResult[];
  transcript: string;
  tokenUsage: { promptTokens: number; outputTokens: number; totalTokens: number };
  energy: UserEnergyState;
  scoringConfigVersionNumber?: number;
}> {
  const db = await getDb();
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

  // Save structured assessment_results (referencing immutable scoring config version) and mark session completed
  await db.exec("BEGIN IMMEDIATE");
  try {
    const insertResult = db.prepare(
      `INSERT INTO assessment_results (
        id, session_id, user_id, challenge_id, competency,
        component_scores_json, final_score, feedback,
        evaluation_status, evaluation_source, model_used,
        articulation_evaluated, prompt_tokens, output_tokens,
        scoring_config_version_id, scoring_config_version_number, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'completed', 'ai_assessment', ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(session_id, competency) DO UPDATE SET
        component_scores_json = excluded.component_scores_json,
        final_score = excluded.final_score,
        feedback = excluded.feedback,
        model_used = excluded.model_used,
        articulation_evaluated = excluded.articulation_evaluated,
        scoring_config_version_id = COALESCE(assessment_results.scoring_config_version_id, excluded.scoring_config_version_id),
        scoring_config_version_number = COALESCE(assessment_results.scoring_config_version_number, excluded.scoring_config_version_number)`
    );

    for (const res of [up, ap, sp]) {
      await insertResult.run(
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
        input.scoringConfigVersionId || null,
        input.scoringConfigVersionNumber ?? null,
        nowIso
      );
    }

    await db.prepare(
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

    await db.exec("COMMIT");
  } catch (err) {
    await db.exec("ROLLBACK");
    throw err;
  }

  // Award independent XP, update Level Progression & Learning Maps atomically (strictly idempotent via sessionId!)
  const completion = await completeChallengeAndAwardXp({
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

  const energy = await getUserEnergyState(input.userId);

  return {
    ...completion,
    assessmentResults: [up, ap, sp],
    transcript: input.transcript,
    tokenUsage: input.tokenUsage,
    energy,
    scoringConfigVersionNumber: input.scoringConfigVersionNumber,
  };
}

// ============================================================================
// RANK SYSTEM, MANUAL UPGRADE & LEADERBOARD (Real Database Persistence)
// ============================================================================

export interface RankOverviewPayload {
  readiness: RankReadinessSnapshot;
  leaderboard: LeaderboardEntry[];
  currentUserPosition: number | null;
}

export type RankUpgradeResult =
  | {
      ok: true;
      fromRank: RankId;
      toRank: RankId;
      overview: RankOverviewPayload;
    }
  | {
      ok: false;
      code:
        | "USER_NOT_FOUND"
        | "MAX_RANK"
        | "REQUIREMENTS_NOT_MET"
        | "ALREADY_UPGRADED";
      error: string;
      overview?: RankOverviewPayload;
    };

/**
 * Queries real users ordered by total EXP across all three Learning Maps,
 * with deterministic tie-breaking (totalExp DESC, rankLevel DESC, currentStreak DESC, createdAt ASC, id ASC).
 */
export async function getRankLeaderboard(
  currentUserId: string,
  limit = 50
): Promise<LeaderboardEntry[]> {
  const db = await getDb();
  const safeLimit = Math.max(1, Math.min(100, Math.round(limit)));

  const rows = await db
    .prepare(
      `SELECT
         u.id,
         u.username,
         u.display_name,
         u.avatar_url,
         u.current_streak,
         u.created_at,
         COALESCE(up.current_level, u.skill_level, 'Beginner') AS rank_id,
         COALESCE(up.xp_understanding, 0) AS xp_understanding,
         COALESCE(up.xp_analyzing, 0) AS xp_analyzing,
         COALESCE(up.xp_speaking, 0) AS xp_speaking
       FROM users u
       LEFT JOIN user_progress up ON up.user_id = u.id
       WHERE u.role = 'user' OR u.id = ?`
    )
    .all(currentUserId) as Record<string, unknown>[];

  const mapped = rows.map((row) => {
    const rankCfg = getRankConfig(String(row.rank_id || "Beginner"));
    const upXp = Math.max(0, Number(row.xp_understanding || 0));
    const apXp = Math.max(0, Number(row.xp_analyzing || 0));
    const spXp = Math.max(0, Number(row.xp_speaking || 0));
    const totalExp = upXp + apXp + spXp;

    return {
      userId: String(row.id),
      username: String(row.username || ""),
      displayName: String(row.display_name || row.username || "Learner"),
      avatarUrl: normalizeAvatarUrl(row.avatar_url),
      rankId: rankCfg.id,
      rankLevel: rankCfg.level,
      totalExp,
      currentStreak: Number(row.current_streak || 0),
      createdAt: String(row.created_at || ""),
      isCurrentUser: String(row.id) === currentUserId,
    };
  });

  mapped.sort((a, b) => {
    if (b.totalExp !== a.totalExp) return b.totalExp - a.totalExp;
    if (b.rankLevel !== a.rankLevel) return b.rankLevel - a.rankLevel;
    if (b.currentStreak !== a.currentStreak)
      return b.currentStreak - a.currentStreak;
    if (a.createdAt !== b.createdAt)
      return a.createdAt.localeCompare(b.createdAt);
    return a.userId.localeCompare(b.userId);
  });

  return mapped.slice(0, safeLimit).map((item, idx) => ({
    position: idx + 1,
    userId: item.userId,
    username: item.username,
    displayName: item.displayName,
    avatarUrl: item.avatarUrl,
    rankId: item.rankId,
    rankLevel: item.rankLevel,
    totalExp: item.totalExp,
    isCurrentUser: item.isCurrentUser,
  }));
}

export async function getRankOverviewForUser(userId: string): Promise<RankOverviewPayload> {
  const db = await getDb();
  await ensureUserProgress(db, userId);

  const progRow = await db
    .prepare("SELECT * FROM user_progress WHERE user_id = ? LIMIT 1")
    .get(userId) as Record<string, unknown> | undefined;

  const currentLevel = String(progRow?.current_level || "Beginner") as RankId;
  const xpByMap: Record<LearningMapId, number> = {
    "understanding-problems": Number(progRow?.xp_understanding || 0),
    "analyzing-perspectives": Number(progRow?.xp_analyzing || 0),
    speaking: Number(progRow?.xp_speaking || 0),
  };

  const readiness = computeRankReadiness(currentLevel, xpByMap);
  const leaderboard = await getRankLeaderboard(userId, 50);
  const selfEntry = leaderboard.find((e) => e.isCurrentUser) || null;

  return {
    readiness,
    leaderboard,
    currentUserPosition: selfEntry ? selfEntry.position : null,
  };
}

/**
 * Atomic, tamper-proof backend Rank Upgrade:
 * - Runs inside BEGIN IMMEDIATE lock to eliminate race conditions and double-clicks.
 * - Verifies all 3 Learning Maps independently reach the SINGLE next Rank's minimum XP.
 * - Never advances more than 1 Rank tier per upgrade.
 * - Protected by UNIQUE(user_id, from_rank, to_rank) audit log so duplicate upgrades cannot happen.
 */
export async function upgradeUserRank(userId: string): Promise<RankUpgradeResult> {
  const db = await getDb();
  const userExists = await db
    .prepare("SELECT id FROM users WHERE id = ? LIMIT 1")
    .get(userId) as { id: string } | undefined;

  if (!userExists) {
    return {
      ok: false,
      code: "USER_NOT_FOUND",
      error: "Akun pengguna tidak ditemukan.",
    };
  }

  await ensureUserProgress(db, userId);

  await db.exec("BEGIN IMMEDIATE");
  try {
    const progRow = await db
      .prepare("SELECT * FROM user_progress WHERE user_id = ? LIMIT 1")
      .get(userId) as Record<string, unknown> | undefined;

    if (!progRow) {
      await db.exec("ROLLBACK");
      return {
        ok: false,
        code: "USER_NOT_FOUND",
        error: "Data progres pengguna tidak ditemukan.",
      };
    }

    const currentRank = getRankConfig(
      String(progRow.current_level || "Beginner")
    );
    const nextRank = getNextRankConfig(currentRank.id);

    if (!nextRank) {
      await db.exec("COMMIT");
      return {
        ok: false,
        code: "MAX_RANK",
        error: "Kamu sudah mencapai Rank tertinggi (Expert).",
        overview: await getRankOverviewForUser(userId),
      };
    }

    const xpUnderstanding = Math.max(0, Number(progRow.xp_understanding || 0));
    const xpAnalyzing = Math.max(0, Number(progRow.xp_analyzing || 0));
    const xpSpeaking = Math.max(0, Number(progRow.xp_speaking || 0));

    const readiness = computeRankReadiness(currentRank.id, {
      "understanding-problems": xpUnderstanding,
      "analyzing-perspectives": xpAnalyzing,
      speaking: xpSpeaking,
    });

    if (!readiness.canUpgradeRank) {
      await db.exec("COMMIT");
      return {
        ok: false,
        code: "REQUIREMENTS_NOT_MET",
        error: `Setiap Learning Map membutuhkan minimal ${nextRank.minXpPerMap} XP untuk naik ke ${nextRank.name}.`,
        overview: await getRankOverviewForUser(userId),
      };
    }

    const alreadyLogged = await db
      .prepare(
        `SELECT id FROM rank_upgrade_history
         WHERE user_id = ? AND from_rank = ? AND to_rank = ?
         LIMIT 1`
      )
      .get(userId, currentRank.id, nextRank.id) as { id: string } | undefined;

    if (alreadyLogged) {
      await db.exec("COMMIT");
      return {
        ok: false,
        code: "ALREADY_UPGRADED",
        error: `Rank ${nextRank.name} sudah pernah dibuka.`,
        overview: await getRankOverviewForUser(userId),
      };
    }

    const nowIso = new Date().toISOString();

    await db.prepare(
      `UPDATE user_progress
       SET current_level = ?, updated_at = ?
       WHERE user_id = ?`
    ).run(nextRank.id, nowIso, userId);

    await db.prepare(
      `INSERT INTO rank_upgrade_history (
        id, user_id, from_rank, to_rank,
        xp_understanding, xp_analyzing, xp_speaking, upgraded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      `rup_${crypto.randomUUID().slice(0, 12)}`,
      userId,
      currentRank.id,
      nextRank.id,
      xpUnderstanding,
      xpAnalyzing,
      xpSpeaking,
      nowIso
    );

    await db.exec("COMMIT");

    return {
      ok: true,
      fromRank: currentRank.id,
      toRank: nextRank.id,
      overview: await getRankOverviewForUser(userId),
    };
  } catch (err) {
    await db.exec("ROLLBACK");
    throw err;
  }
}

// ============================================================================
// VERSIONED SCORING CONFIGURATION (Single Source of Truth: AI + How to Play)
// ============================================================================

function mapScoringConfigRow(
  row: Record<string, unknown>
): ScoringConfigurationRecord {
  const fallback = buildDefaultScoringConfiguration();
  const parsed = safeParseJson<ScoringConfigurationPayload>(
    row.config_json,
    fallback
  );
  const statusRaw = String(row.status || "draft");
  const status: ScoringConfigStatus =
    statusRaw === "published"
      ? "published"
      : statusRaw === "archived"
      ? "archived"
      : "draft";

  return {
    id: String(row.id),
    versionNumber: Number(row.version_number || 1),
    status,
    notes: String(row.notes || ""),
    config: parsed?.categories ? parsed : fallback,
    createdBy: row.created_by ? String(row.created_by) : null,
    publishedBy: row.published_by ? String(row.published_by) : null,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
    publishedAt: row.published_at ? String(row.published_at) : null,
  };
}

async function ensurePublishedScoringConfig(
  db: AsyncDatabase
): Promise<ScoringConfigurationRecord> {
  const existing = await db
    .prepare(
      `SELECT * FROM scoring_configuration_versions
       WHERE status = 'published'
       ORDER BY version_number DESC
       LIMIT 1`
    )
    .get() as Record<string, unknown> | undefined;

  if (existing) {
    return mapScoringConfigRow(existing);
  }

  const nowIso = new Date().toISOString();
  const id = "scfg_v1_default";
  const defaultConfig = buildDefaultScoringConfiguration();

  await db.prepare(
    `INSERT OR IGNORE INTO scoring_configuration_versions (
      id, version_number, status, config_json, notes,
      created_by, published_by, created_at, updated_at, published_at
    ) VALUES (?, 1, 'published', ?, ?, 'system', 'system', ?, ?, ?)`
  ).run(
    id,
    JSON.stringify(defaultConfig),
    "Konfigurasi standar awal Scrolio (3 kategori, bobot 100%).",
    nowIso,
    nowIso,
    nowIso
  );

  const row = await db
    .prepare(
      `SELECT * FROM scoring_configuration_versions
       WHERE status = 'published'
       ORDER BY version_number DESC
       LIMIT 1`
    )
    .get() as Record<string, unknown>;

  return mapScoringConfigRow(row);
}

/**
 * Returns the SINGLE authoritative PUBLISHED Scoring Configuration.
 * Drafts are NEVER returned here. Consumed by both AI Evaluation and How to Play.
 */
export async function getPublishedScoringConfig(): Promise<ScoringConfigurationRecord> {
  const db = await getDb();
  return await ensurePublishedScoringConfig(db);
}

export async function getScoringConfigById(
  versionId: string
): Promise<ScoringConfigurationRecord | null> {
  const db = await getDb();
  const row = await db
    .prepare(
      "SELECT * FROM scoring_configuration_versions WHERE id = ? LIMIT 1"
    )
    .get(versionId) as Record<string, unknown> | undefined;
  return row ? mapScoringConfigRow(row) : null;
}

export async function getAdminScoringConfigState(): Promise<{
  published: ScoringConfigurationRecord;
  draft: ScoringConfigurationRecord | null;
  history: ScoringConfigurationRecord[];
}> {
  const db = await getDb();
  const published = await ensurePublishedScoringConfig(db);

  const draftRow = await db
    .prepare(
      `SELECT * FROM scoring_configuration_versions
       WHERE status = 'draft'
       ORDER BY updated_at DESC
       LIMIT 1`
    )
    .get() as Record<string, unknown> | undefined;

  const historyRows = await db
    .prepare(
      `SELECT * FROM scoring_configuration_versions
       WHERE status IN ('published', 'archived')
       ORDER BY version_number DESC
       LIMIT 20`
    )
    .all() as Record<string, unknown>[];

  return {
    published,
    draft: draftRow ? mapScoringConfigRow(draftRow) : null,
    history: historyRows.map(mapScoringConfigRow),
  };
}

/**
 * Saves an admin draft without modifying the active published version.
 * Live AI and regular users on /how-to-play remain unaffected until publishScoringConfig().
 */
export async function saveScoringConfigDraft(input: {
  config: ScoringConfigurationPayload;
  notes?: string;
  adminUserId: string;
}): Promise<ScoringConfigurationRecord> {
  const db = await getDb();
  await ensurePublishedScoringConfig(db);
  const nowIso = new Date().toISOString();

  await db.exec("BEGIN IMMEDIATE");
  try {
    const existingDraft = await db
      .prepare(
        `SELECT * FROM scoring_configuration_versions
         WHERE status = 'draft'
         ORDER BY updated_at DESC
         LIMIT 1`
      )
      .get() as Record<string, unknown> | undefined;

    if (existingDraft) {
      await db.prepare(
        `UPDATE scoring_configuration_versions
         SET config_json = ?, notes = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        JSON.stringify(input.config),
        (input.notes || "").trim(),
        nowIso,
        String(existingDraft.id)
      );
      const updated = await db
        .prepare("SELECT * FROM scoring_configuration_versions WHERE id = ?")
        .get(String(existingDraft.id)) as Record<string, unknown>;
      await db.exec("COMMIT");
      return mapScoringConfigRow(updated);
    }

    const maxRow = await db
      .prepare(
        "SELECT COALESCE(MAX(version_number), 0) AS max_ver FROM scoring_configuration_versions"
      )
      .get() as { max_ver: number };
    const nextVersion = Number(maxRow?.max_ver || 0) + 1;
    const draftId = `scfg_draft_${crypto.randomUUID().slice(0, 10)}`;

    await db.prepare(
      `INSERT INTO scoring_configuration_versions (
        id, version_number, status, config_json, notes,
        created_by, published_by, created_at, updated_at, published_at
      ) VALUES (?, ?, 'draft', ?, ?, ?, NULL, ?, ?, NULL)`
    ).run(
      draftId,
      nextVersion,
      JSON.stringify(input.config),
      (input.notes || "").trim(),
      input.adminUserId,
      nowIso,
      nowIso
    );

    const inserted = await db
      .prepare("SELECT * FROM scoring_configuration_versions WHERE id = ?")
      .get(draftId) as Record<string, unknown>;
    await db.exec("COMMIT");
    return mapScoringConfigRow(inserted);
  } catch (err) {
    await db.exec("ROLLBACK");
    throw err;
  }
}

/**
 * Atomically publishes a validated Scoring Configuration as a NEW immutable version:
 * - Archives previous published version(s) so past challenge results retain exact historical reference.
 * - Cleans up active draft by promoting it or creating the new published version.
 * - Never mutates past assessment_results.
 */
export async function publishScoringConfig(input: {
  config: ScoringConfigurationPayload;
  notes?: string;
  adminUserId: string;
}): Promise<ScoringConfigurationRecord> {
  const db = await getDb();
  await ensurePublishedScoringConfig(db);
  const nowIso = new Date().toISOString();

  await db.exec("BEGIN IMMEDIATE");
  try {
    const maxPublishedRow = await db
      .prepare(
        `SELECT COALESCE(MAX(version_number), 0) AS max_ver
         FROM scoring_configuration_versions
         WHERE status IN ('published', 'archived')`
      )
      .get() as { max_ver: number };
    const nextVersion = Number(maxPublishedRow?.max_ver || 0) + 1;

    // Archive currently published version(s) without modifying their config_json
    await db.prepare(
      `UPDATE scoring_configuration_versions
       SET status = 'archived', updated_at = ?
       WHERE status = 'published'`
    ).run(nowIso);

    // Delete pending draft rows so admin starts clean after publishing
    await db.prepare(
      `DELETE FROM scoring_configuration_versions WHERE status = 'draft'`
    ).run();

    const newId = `scfg_v${nextVersion}_${crypto.randomUUID().slice(0, 8)}`;
    await db.prepare(
      `INSERT INTO scoring_configuration_versions (
        id, version_number, status, config_json, notes,
        created_by, published_by, created_at, updated_at, published_at
      ) VALUES (?, ?, 'published', ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      newId,
      nextVersion,
      JSON.stringify(input.config),
      (input.notes || `Publikasi versi ${nextVersion}`).trim(),
      input.adminUserId,
      input.adminUserId,
      nowIso,
      nowIso,
      nowIso
    );

    const published = await db
      .prepare("SELECT * FROM scoring_configuration_versions WHERE id = ?")
      .get(newId) as Record<string, unknown>;
    await db.exec("COMMIT");
    return mapScoringConfigRow(published);
  } catch (err) {
    await db.exec("ROLLBACK");
    throw err;
  }
}

// ============================================================================
// DAILY QUEST SYSTEM (XP for All + 24h Server Reset in Asia/Jakarta)
// ============================================================================

function mapDailyQuestTemplateRow(
  row: Record<string, unknown>
): DailyQuestTemplate {
  const statusRaw = String(row.status || "draft");
  const status: QuestTemplateStatus =
    statusRaw === "published"
      ? "published"
      : statusRaw === "disabled"
      ? "disabled"
      : "draft";

  const accentRaw = String(row.accent || "indigo");
  const accent: QuestAccentColor =
    accentRaw === "coral" || accentRaw === "yellow" || accentRaw === "mint"
      ? accentRaw
      : "indigo";

  return {
    id: String(row.id),
    title: String(row.title),
    description: String(row.description),
    activityType: (String(row.activity_type || "complete_challenges") as QuestActivityType),
    targetCount: Math.max(1, Number(row.target_count || 1)),
    rewardXpPerMap: Math.max(1, Number(row.reward_xp_per_map || 30)),
    accent,
    sortOrder: Number(row.sort_order || 1),
    status,
    startDate: row.start_date ? String(row.start_date) : null,
    endDate: row.end_date ? String(row.end_date) : null,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function mapUserDailyQuestRow(
  row: Record<string, unknown>
): UserDailyQuestStatus {
  const target = Math.max(1, Number(row.target_count_snapshot || 1));
  const progress = Math.max(0, Math.min(target, Number(row.progress_count || 0)));
  const rewardXpPerMap = Math.max(1, Number(row.reward_xp_per_map_snapshot || 30));
  const statusRaw = String(row.status || "not_started");
  const status: UserQuestProgressState =
    statusRaw === "completed"
      ? "completed"
      : statusRaw === "in_progress"
      ? "in_progress"
      : "not_started";
  const accentRaw = String(row.accent_snapshot || "indigo");
  const accent: QuestAccentColor =
    accentRaw === "coral" || accentRaw === "yellow" || accentRaw === "mint"
      ? accentRaw
      : "indigo";

  const targetMapRaw = row.target_map_snapshot
    ? String(row.target_map_snapshot)
    : null;
  const targetMap: LearningMapId | null =
    targetMapRaw === "understanding-problems" ||
    targetMapRaw === "analyzing-perspectives" ||
    targetMapRaw === "speaking"
      ? targetMapRaw
      : null;

  return {
    questId: String(row.quest_id),
    periodKey: String(row.period_key),
    title: String(row.title_snapshot),
    description: String(row.description_snapshot),
    activityType: String(
      row.activity_type_snapshot || "complete_challenges"
    ) as QuestActivityType,
    targetMap,
    targetCount: target,
    currentProgress: progress,
    rewardXpPerMap,
    totalRewardXp: getTotalXpForAllReward(rewardXpPerMap),
    accent,
    sortOrder: Number(row.sort_order_snapshot || 1),
    status,
    rewardGranted: Boolean(row.reward_granted),
    rewardIdempotencyKey: row.reward_idempotency_key
      ? String(row.reward_idempotency_key)
      : null,
    completedAt: row.completed_at ? String(row.completed_at) : null,
    rewardGrantedAt: row.reward_granted_at
      ? String(row.reward_granted_at)
      : null,
  };
}

async function ensureDefaultDailyQuestTemplates(db: AsyncDatabase): Promise<void> {
  const countRow = await db
    .prepare("SELECT COUNT(*) AS cnt FROM daily_quest_templates")
    .get() as { cnt: number };
  if (Number(countRow?.cnt || 0) > 0) return;

  const nowIso = new Date().toISOString();
  const insert = db.prepare(
    `INSERT OR IGNORE INTO daily_quest_templates (
      id, title, description, activity_type, target_count, reward_xp_per_map,
      accent, sort_order, status, start_date, end_date, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'system', ?, ?)`
  );

  for (const tpl of DEFAULT_DAILY_QUEST_TEMPLATES) {
    await insert.run(
      tpl.id,
      tpl.title,
      tpl.description,
      tpl.activityType,
      tpl.targetCount,
      tpl.rewardXpPerMap,
      tpl.accent,
      tpl.sortOrder,
      tpl.status,
      tpl.startDate,
      tpl.endDate,
      nowIso,
      nowIso
    );
  }
}

async function readDailyQuestSettingsFromDb(db: AsyncDatabase): Promise<DailyQuestSettings> {
  const row = await db
    .prepare(
      "SELECT value, updated_at FROM app_settings WHERE key = 'daily_quest_settings' LIMIT 1"
    )
    .get() as { value: string; updated_at: string } | undefined;

  if (!row) {
    return {
      timezone: DEFAULT_DAILY_QUEST_TIMEZONE,
      updatedAt: new Date().toISOString(),
    };
  }
  const parsed = safeParseJson<Partial<DailyQuestSettings>>(row.value, {});
  const tz =
    parsed.timezone && isValidTimeZone(parsed.timezone)
      ? parsed.timezone
      : DEFAULT_DAILY_QUEST_TIMEZONE;

  return {
    timezone: tz,
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export async function getDailyQuestSettings(): Promise<DailyQuestSettings> {
  const db = await getDb();
  return await readDailyQuestSettingsFromDb(db);
}

export async function updateDailyQuestSettings(input: {
  timezone: string;
}): Promise<DailyQuestSettings> {
  const db = await getDb();
  const tz = isValidTimeZone(input.timezone)
    ? input.timezone
    : DEFAULT_DAILY_QUEST_TIMEZONE;
  const nowIso = new Date().toISOString();
  const payload = { timezone: tz };

  await db.prepare(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES ('daily_quest_settings', ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(JSON.stringify(payload), nowIso);

  return { timezone: tz, updatedAt: nowIso };
}

export async function listAdminDailyQuestTemplates(): Promise<DailyQuestTemplate[]> {
  const db = await getDb();
  await ensureDefaultDailyQuestTemplates(db);
  const rows = await db
    .prepare(
      `SELECT * FROM daily_quest_templates
       ORDER BY sort_order ASC, created_at ASC`
    )
    .all() as Record<string, unknown>[];
  return rows.map(mapDailyQuestTemplateRow);
}

export async function createDailyQuestTemplate(input: {
  title: string;
  description: string;
  activityType: QuestActivityType;
  targetCount: number;
  rewardXpPerMap: number;
  accent: QuestAccentColor;
  sortOrder?: number;
  status: QuestTemplateStatus;
  startDate?: string | null;
  endDate?: string | null;
  adminUserId: string;
}): Promise<DailyQuestTemplate> {
  const db = await getDb();
  await ensureDefaultDailyQuestTemplates(db);
  const nowIso = new Date().toISOString();

  const maxSortRow = await db
    .prepare("SELECT COALESCE(MAX(sort_order), 0) AS max_sort FROM daily_quest_templates")
    .get() as { max_sort: number };
  const sortOrder = input.sortOrder ?? Number(maxSortRow?.max_sort || 0) + 1;
  const id = `dq_${crypto.randomUUID().slice(0, 10)}`;

  await db.prepare(
    `INSERT INTO daily_quest_templates (
      id, title, description, activity_type, target_count, reward_xp_per_map,
      accent, sort_order, status, start_date, end_date, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.title.trim(),
    input.description.trim(),
    input.activityType,
    input.targetCount,
    input.rewardXpPerMap,
    input.accent,
    sortOrder,
    input.status,
    input.startDate || null,
    input.endDate || null,
    input.adminUserId,
    nowIso,
    nowIso
  );

  const row = await db
    .prepare("SELECT * FROM daily_quest_templates WHERE id = ?")
    .get(id) as Record<string, unknown>;
  return mapDailyQuestTemplateRow(row);
}

export async function updateDailyQuestTemplate(
  id: string,
  patch: Partial<{
    title: string;
    description: string;
    activityType: QuestActivityType;
    targetCount: number;
    rewardXpPerMap: number;
    accent: QuestAccentColor;
    sortOrder: number;
    status: QuestTemplateStatus;
    startDate: string | null;
    endDate: string | null;
  }>
): Promise<DailyQuestTemplate | null> {
  const db = await getDb();
  await ensureDefaultDailyQuestTemplates(db);

  const existing = await db
    .prepare("SELECT * FROM daily_quest_templates WHERE id = ? LIMIT 1")
    .get(id) as Record<string, unknown> | undefined;
  if (!existing) return null;

  const current = mapDailyQuestTemplateRow(existing);
  const nowIso = new Date().toISOString();

  // Note: updating template NEVER mutates existing daily_quest_user_progress snapshots
  // so in-progress user quests for today remain safely protected.
  await db.prepare(
    `UPDATE daily_quest_templates
     SET title = ?,
         description = ?,
         activity_type = ?,
         target_count = ?,
         reward_xp_per_map = ?,
         accent = ?,
         sort_order = ?,
         status = ?,
         start_date = ?,
         end_date = ?,
         updated_at = ?
     WHERE id = ?`
  ).run(
    patch.title !== undefined ? patch.title.trim() : current.title,
    patch.description !== undefined
      ? patch.description.trim()
      : current.description,
    patch.activityType ?? current.activityType,
    patch.targetCount ?? current.targetCount,
    patch.rewardXpPerMap ?? current.rewardXpPerMap,
    patch.accent ?? current.accent,
    patch.sortOrder ?? current.sortOrder,
    patch.status ?? current.status,
    patch.startDate !== undefined ? patch.startDate : current.startDate,
    patch.endDate !== undefined ? patch.endDate : current.endDate,
    nowIso,
    id
  );

  const updated = await db
    .prepare("SELECT * FROM daily_quest_templates WHERE id = ?")
    .get(id) as Record<string, unknown>;
  return mapDailyQuestTemplateRow(updated);
}

export async function deleteDailyQuestTemplate(id: string): Promise<boolean> {
  const db = await getDb();
  const res = await db
    .prepare("DELETE FROM daily_quest_templates WHERE id = ?")
    .run(id);
  return Number(res.changes || 0) > 0;
}

export async function reorderDailyQuestTemplates(
  orderedIds: string[]
): Promise<DailyQuestTemplate[]> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  await db.exec("BEGIN IMMEDIATE");
  try {
    const stmt = db.prepare(
      "UPDATE daily_quest_templates SET sort_order = ?, updated_at = ? WHERE id = ?"
    );
    for (let idx = 0; idx < orderedIds.length; idx++) {
      await stmt.run(idx + 1, nowIso, orderedIds[idx]);
    }
    await db.exec("COMMIT");
  } catch (err) {
    await db.exec("ROLLBACK");
    throw err;
  }
  return await listAdminDailyQuestTemplates();
}

/**
 * Ensures snapshot rows exist in `daily_quest_user_progress` for all active published
 * templates for (userId, periodKey). Existing snapshots are NEVER overwritten mid-period!
 */
async function ensureUserDailyQuestSnapshotsForPeriod(
  db: AsyncDatabase,
  userId: string,
  periodKey: string,
  timezone: string,
  nowIso: string
): Promise<void> {
  await ensureDefaultDailyQuestTemplates(db);

  const templateRows = await db
    .prepare(
      `SELECT * FROM daily_quest_templates
       WHERE status = 'published'
       ORDER BY sort_order ASC, created_at ASC`
    )
    .all() as Record<string, unknown>[];

  const activeTemplates = templateRows
    .map(mapDailyQuestTemplateRow)
    .filter((tpl) => isTemplateActiveForPeriod(tpl, periodKey));

  const insertSnapshot = db.prepare(
    `INSERT OR IGNORE INTO daily_quest_user_progress (
      id, user_id, quest_id, period_key, timezone,
      title_snapshot, description_snapshot, activity_type_snapshot,
      target_map_snapshot, target_count_snapshot, reward_xp_per_map_snapshot, accent_snapshot,
      sort_order_snapshot, progress_count, status, reward_granted,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'not_started', 0, ?, ?)`
  );

  for (const tpl of activeTemplates) {
    let snapTitle = tpl.title;
    let snapDesc = tpl.description;
    let snapTarget = tpl.targetCount;
    let snapMap: LearningMapId | null = null;

    if (tpl.activityType === "earn_random_map_xp") {
      const rolled = rollRandomMapXpQuest(
        `${userId}:${periodKey}:${tpl.id}`,
        tpl.targetCount
      );
      snapTitle = rolled.title;
      snapDesc = rolled.description;
      snapTarget = rolled.targetXp;
      snapMap = rolled.targetMap;
    }

    await insertSnapshot.run(
      `dqp_${crypto.randomUUID().slice(0, 12)}`,
      userId,
      tpl.id,
      periodKey,
      timezone,
      snapTitle,
      snapDesc,
      tpl.activityType,
      snapMap,
      snapTarget,
      tpl.rewardXpPerMap,
      tpl.accent,
      tpl.sortOrder,
      nowIso,
      nowIso
    );
  }
}

/**
 * Returns authoritative Daily Quests for the current server daily period (00:00 WIB reset).
 * Safe against device clock differences, midnight transitions, and multi-device sessions.
 */
export async function getUserDailyQuestsForPeriod(
  userId: string,
  nowDate: Date = new Date()
): Promise<DailyQuestPeriodPayload> {
  const db = await getDb();
  const settings = await readDailyQuestSettingsFromDb(db);
  const period = getDailyPeriodInfo(nowDate, settings.timezone);

  if (!userId || userId === "guest") {
    await ensureDefaultDailyQuestTemplates(db);
    const templates = (
      await db
        .prepare(
          `SELECT * FROM daily_quest_templates
           WHERE status = 'published'
           ORDER BY sort_order ASC, created_at ASC`
        )
        .all() as Record<string, unknown>[]
    )
      .map(mapDailyQuestTemplateRow)
      .filter((tpl) => isTemplateActiveForPeriod(tpl, period.periodKey));

    return {
      periodKey: period.periodKey,
      timezone: period.timezone,
      serverTime: period.serverTime,
      nextResetAt: period.nextResetAt,
      secondsUntilReset: period.secondsUntilReset,
      quests: templates.map((tpl) => {
        if (tpl.activityType === "earn_random_map_xp") {
          const rolled = rollRandomMapXpQuest(
            `guest:${period.periodKey}:${tpl.id}`,
            tpl.targetCount
          );
          return {
            questId: tpl.id,
            periodKey: period.periodKey,
            title: rolled.title,
            description: rolled.description,
            activityType: tpl.activityType,
            targetMap: rolled.targetMap,
            targetCount: rolled.targetXp,
            currentProgress: 0,
            rewardXpPerMap: tpl.rewardXpPerMap,
            totalRewardXp: getTotalXpForAllReward(tpl.rewardXpPerMap),
            accent: tpl.accent,
            sortOrder: tpl.sortOrder,
            status: "not_started",
            rewardGranted: false,
            rewardIdempotencyKey: null,
            completedAt: null,
            rewardGrantedAt: null,
          };
        }
        return {
          questId: tpl.id,
          periodKey: period.periodKey,
          title: tpl.title,
          description: tpl.description,
          activityType: tpl.activityType,
          targetMap: null,
          targetCount: tpl.targetCount,
          currentProgress: 0,
          rewardXpPerMap: tpl.rewardXpPerMap,
          totalRewardXp: getTotalXpForAllReward(tpl.rewardXpPerMap),
          accent: tpl.accent,
          sortOrder: tpl.sortOrder,
          status: "not_started",
          rewardGranted: false,
          rewardIdempotencyKey: null,
          completedAt: null,
          rewardGrantedAt: null,
        };
      }),
    };
  }

  await ensureUserDailyQuestSnapshotsForPeriod(
    db,
    userId,
    period.periodKey,
    period.timezone,
    period.serverTime
  );

  const rows = await db
    .prepare(
      `SELECT * FROM daily_quest_user_progress
       WHERE user_id = ? AND period_key = ?
       ORDER BY sort_order_snapshot ASC, created_at ASC`
    )
    .all(userId, period.periodKey) as Record<string, unknown>[];

  return {
    periodKey: period.periodKey,
    timezone: period.timezone,
    serverTime: period.serverTime,
    nextResetAt: period.nextResetAt,
    secondsUntilReset: period.secondsUntilReset,
    quests: rows.map(mapUserDailyQuestRow),
  };
}

/**
 * Executed INSIDE `completeChallengeAndAwardXp`'s BEGIN IMMEDIATE transaction.
 * - Supports both `complete_challenges` (+1 per unique challenge) and `earn_random_map_xp` (+earned XP on rolled map).
 * - Deduplicates each unique `challenge_id` AT MOST ONCE per (user, quest, period_key).
 * - Marks quest `status = 'completed'` when target is reached so the user can claim XP via the Claim button!
 */
async function advanceDailyQuestsForChallengeCompletionTx(
  db: AsyncDatabase,
  input: {
    userId: string;
    challengeId: string;
    historyId: string;
    xpEarnedByMap: Record<LearningMapId, number>;
    completedAtIso: string;
  }
): Promise<void> {
  const settings = await readDailyQuestSettingsFromDb(db);
  const completedDate = new Date(input.completedAtIso);
  const period = getDailyPeriodInfo(
    Number.isFinite(completedDate.getTime()) ? completedDate : new Date(),
    settings.timezone
  );

  await ensureUserDailyQuestSnapshotsForPeriod(
    db,
    input.userId,
    period.periodKey,
    period.timezone,
    input.completedAtIso
  );

  const activeRows = await db
    .prepare(
      `SELECT * FROM daily_quest_user_progress
       WHERE user_id = ? AND period_key = ?
       ORDER BY sort_order_snapshot ASC`
    )
    .all(input.userId, period.periodKey) as Record<string, unknown>[];

  for (const row of activeRows) {
    const questId = String(row.quest_id);
    const activityType = String(
      row.activity_type_snapshot || "complete_challenges"
    ) as QuestActivityType;
    const target = Math.max(1, Number(row.target_count_snapshot || 1));

    let delta = 1;
    if (activityType === "earn_random_map_xp") {
      const targetMapRaw = row.target_map_snapshot
        ? String(row.target_map_snapshot)
        : null;
      const targetMap: LearningMapId | null =
        targetMapRaw === "understanding-problems" ||
        targetMapRaw === "analyzing-perspectives" ||
        targetMapRaw === "speaking"
          ? targetMapRaw
          : null;
      if (!targetMap) continue;
      delta = Math.max(0, Math.round(input.xpEarnedByMap[targetMap] || 0));
      if (delta <= 0) continue;
    }

    if (activityType === "complete_challenges") {
      // Complete N Feeds strictly counts distinct feeds per day (replaying the exact same feed won't double-count)
      const alreadyCountedFeed = await db
        .prepare(
          `SELECT 1 FROM daily_quest_progress_events
           WHERE user_id = ? AND quest_id = ? AND period_key = ? AND challenge_id = ?
           LIMIT 1`
        )
        .get(input.userId, questId, period.periodKey, input.challengeId);
      if (alreadyCountedFeed) {
        continue;
      }
    }

    // Deduplicate per (user, quest, period_key, challenge_history_id) so every genuine completed attempt
    // counts toward EXP quests while preventing double-counting on refresh/replay of the same attempt.
    const eventRes = await db
      .prepare(
        `INSERT OR IGNORE INTO daily_quest_progress_events (
          id, user_id, quest_id, period_key, challenge_id, challenge_history_id, progress_delta, completed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        `dqe_${crypto.randomUUID().slice(0, 12)}`,
        input.userId,
        questId,
        period.periodKey,
        input.challengeId,
        input.historyId,
        delta,
        input.completedAtIso
      );

    if (Number(eventRes.changes || 0) === 0) {
      continue;
    }

    const sumRow = await db
      .prepare(
        `SELECT COALESCE(SUM(progress_delta), 0) AS total_delta
         FROM daily_quest_progress_events
         WHERE user_id = ? AND quest_id = ? AND period_key = ?`
      )
      .get(input.userId, questId, period.periodKey) as { total_delta: number };

    const nextProgress = Math.min(target, Number(sumRow?.total_delta || 0));
    const reachedTarget = nextProgress >= target;
    const nextStatus: UserQuestProgressState = reachedTarget
      ? "completed"
      : nextProgress > 0
      ? "in_progress"
      : "not_started";

    await db.prepare(
      `UPDATE daily_quest_user_progress
       SET progress_count = ?,
           status = ?,
           completed_at = COALESCE(completed_at, ?),
           updated_at = ?
       WHERE user_id = ? AND quest_id = ? AND period_key = ?`
    ).run(
      nextProgress,
      nextStatus,
      reachedTarget ? input.completedAtIso : null,
      input.completedAtIso,
      input.userId,
      questId,
      period.periodKey
    );
  }
}

export type ClaimDailyQuestResult =
  | {
      ok: true;
      grant: DailyQuestRewardGrant;
      dailyQuests: DailyQuestPeriodPayload;
    }
  | {
      ok: false;
      code: "NOT_FOUND" | "NOT_COMPLETED" | "ALREADY_CLAIMED";
      error: string;
      dailyQuests?: DailyQuestPeriodPayload;
    };

/**
 * Atomic, strictly idempotent manual Claim endpoint for Daily Quest XP for All:
 * - Verifies quest is completed (`progress_count >= target_count_snapshot`) and not yet claimed.
 * - Grants equal XP to ALL THREE Learning Maps in `user_progress`, `users.total_xp`, `learning_map_progress`,
 *   `daily_quest_reward_transactions`, and `xp_transactions` (`source = 'daily_quest'`).
 * - NEVER auto-upgrades Rank; prevents double claim via BEGIN IMMEDIATE + UNIQUE constraints.
 */
export async function claimDailyQuestReward(input: {
  userId: string;
  questId: string;
  periodKey?: string;
  nowDate?: Date;
}): Promise<ClaimDailyQuestResult> {
  const db = await getDb();
  await ensureUserProgress(db, input.userId);
  const nowDate = input.nowDate || new Date();
  const settings = await readDailyQuestSettingsFromDb(db);
  const currentPeriod = getDailyPeriodInfo(nowDate, settings.timezone);
  const periodKey = input.periodKey || currentPeriod.periodKey;
  const nowIso = nowDate.toISOString();

  await db.exec("BEGIN IMMEDIATE");
  try {
    const row = await db
      .prepare(
        `SELECT * FROM daily_quest_user_progress
         WHERE user_id = ? AND quest_id = ? AND period_key = ?
         LIMIT 1`
      )
      .get(input.userId, input.questId, periodKey) as
      | Record<string, unknown>
      | undefined;

    if (!row) {
      await db.exec("COMMIT");
      return {
        ok: false,
        code: "NOT_FOUND",
        error: "Daily Quest tidak ditemukan untuk periode hari ini.",
        dailyQuests: await getUserDailyQuestsForPeriod(input.userId, nowDate),
      };
    }

    const target = Math.max(1, Number(row.target_count_snapshot || 1));
    const progress = Math.max(0, Number(row.progress_count || 0));
    const alreadyGranted = Boolean(row.reward_granted);

    if (alreadyGranted) {
      await db.exec("COMMIT");
      return {
        ok: false,
        code: "ALREADY_CLAIMED",
        error: "Reward Daily Quest ini sudah diklaim.",
        dailyQuests: await getUserDailyQuestsForPeriod(input.userId, nowDate),
      };
    }

    if (String(row.status) !== "completed" || progress < target) {
      await db.exec("COMMIT");
      return {
        ok: false,
        code: "NOT_COMPLETED",
        error: "Selesaikan target Daily Quest terlebih dahulu sebelum klaim EXP.",
        dailyQuests: await getUserDailyQuestsForPeriod(input.userId, nowDate),
      };
    }

    const rewardPerMap = Math.max(
      1,
      Number(row.reward_xp_per_map_snapshot || 30)
    );
    const idempotencyKey = `dq_reward:${input.userId}:${periodKey}:${input.questId}`;
    const xpByMap = buildEqualXpForAllDistribution(rewardPerMap);
    const totalRewardXp = getTotalXpForAllReward(rewardPerMap);

    const rewardInsert = await db
      .prepare(
        `INSERT OR IGNORE INTO daily_quest_reward_transactions (
          id, user_id, quest_id, period_key, idempotency_key,
          xp_understanding, xp_analyzing, xp_speaking, total_xp, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        `dqr_${crypto.randomUUID().slice(0, 12)}`,
        input.userId,
        input.questId,
        periodKey,
        idempotencyKey,
        xpByMap["understanding-problems"],
        xpByMap["analyzing-perspectives"],
        xpByMap.speaking,
        totalRewardXp,
        nowIso
      );

    if (Number(rewardInsert.changes || 0) !== 1) {
      await db.exec("COMMIT");
      return {
        ok: false,
        code: "ALREADY_CLAIMED",
        error: "Reward Daily Quest ini sudah diklaim.",
        dailyQuests: await getUserDailyQuestsForPeriod(input.userId, nowDate),
      };
    }

    await db.prepare(
      `UPDATE daily_quest_user_progress
       SET reward_granted = 1,
           reward_idempotency_key = ?,
           reward_granted_at = ?,
           updated_at = ?
       WHERE user_id = ? AND quest_id = ? AND period_key = ?`
    ).run(
      idempotencyKey,
      nowIso,
      nowIso,
      input.userId,
      input.questId,
      periodKey
    );

    // Distribute XP for All equally to all 3 Learning Maps in main user_progress
    await db.prepare(
      `UPDATE user_progress
       SET xp_understanding = xp_understanding + ?,
           xp_analyzing = xp_analyzing + ?,
           xp_speaking = xp_speaking + ?,
           updated_at = ?
       WHERE user_id = ?`
    ).run(
      xpByMap["understanding-problems"],
      xpByMap["analyzing-perspectives"],
      xpByMap.speaking,
      nowIso,
      input.userId
    );

    // Sync users.total_xp (Leaderboard & Profile)
    await db.prepare(
      `UPDATE users
       SET total_xp = (
         SELECT xp_understanding + xp_analyzing + xp_speaking
         FROM user_progress WHERE user_id = ?
       )
       WHERE id = ?`
    ).run(input.userId, input.userId);

    const updatedProg = await db
      .prepare(
        "SELECT xp_understanding, xp_analyzing, xp_speaking FROM user_progress WHERE user_id = ?"
      )
      .get(input.userId) as Record<string, unknown>;

    const latestXpByMap: Record<LearningMapId, number> = {
      "understanding-problems": Number(updatedProg?.xp_understanding || 0),
      "analyzing-perspectives": Number(updatedProg?.xp_analyzing || 0),
      speaking: Number(updatedProg?.xp_speaking || 0),
    };

    const insertXpTx = db.prepare(
      `INSERT OR IGNORE INTO xp_transactions (
        id, user_id, challenge_history_id, challenge_id, map_id,
        xp_earned, source, reference_id, created_at
      ) VALUES (?, ?, NULL, ?, ?, ?, 'daily_quest', ?, ?)`
    );

    for (const mapId of LEARNING_MAP_IDS) {
      await insertXpTx.run(
        `tx_${crypto.randomUUID().slice(0, 12)}`,
        input.userId,
        input.questId,
        mapId,
        xpByMap[mapId],
        idempotencyKey,
        nowIso
      );

      const mapRow = await db
        .prepare(
          "SELECT completed_node_ids FROM learning_map_progress WHERE user_id = ? AND map_id = ?"
        )
        .get(input.userId, mapId) as { completed_node_ids: string } | undefined;

      const completedIds = safeParseJson<string[]>(
        mapRow?.completed_node_ids,
        []
      );
      const resolved = resolveLearningMapNodes(
        mapId,
        completedIds,
        latestXpByMap[mapId]
      );

      await db.prepare(
        `UPDATE learning_map_progress
         SET total_xp = ?,
             current_node_id = ?,
             completion_percentage = ?,
             updated_at = ?
         WHERE user_id = ? AND map_id = ?`
      ).run(
        latestXpByMap[mapId],
        resolved.currentNodeId,
        resolved.pathCompletionPercent,
        nowIso,
        input.userId,
        mapId
      );
    }

    await db.exec("COMMIT");

    const grant: DailyQuestRewardGrant = {
      questId: input.questId,
      periodKey,
      title: String(row.title_snapshot),
      rewardXpPerMap: rewardPerMap,
      totalRewardXp,
      idempotencyKey,
      grantedAt: nowIso,
      xpByMap,
    };

    return {
      ok: true,
      grant,
      dailyQuests: await getUserDailyQuestsForPeriod(input.userId, nowDate),
    };
  } catch (err) {
    await db.exec("ROLLBACK");
    throw err;
  }
}

// ============================================================================
// DAILY STREAK SYSTEM (Server-Authoritative WIB Days + Auto Ignition on New Day)
// ============================================================================

async function backfillUserStreakDaysFromHistory(
  db: AsyncDatabase,
  userId: string,
  timezone: string,
  excludeHistoryId?: string
): Promise<void> {
  const countRow = await db
    .prepare("SELECT COUNT(*) AS cnt FROM user_streak_days WHERE user_id = ?")
    .get(userId) as { cnt: number };
  if (Number(countRow?.cnt || 0) > 0) return;

  const historyRows = (
    excludeHistoryId
      ? await db
          .prepare(
            `SELECT id, challenge_id, completed_at
             FROM challenge_history
             WHERE user_id = ? AND status = 'completed' AND id != ?
             ORDER BY completed_at ASC`
          )
          .all(userId, excludeHistoryId)
      : await db
          .prepare(
            `SELECT id, challenge_id, completed_at
             FROM challenge_history
             WHERE user_id = ? AND status = 'completed'
             ORDER BY completed_at ASC`
          )
          .all(userId)
  ) as { id: string; challenge_id: string; completed_at: string }[];

  if (historyRows.length === 0) return;

  const insert = db.prepare(
    `INSERT OR IGNORE INTO user_streak_days (
      id, user_id, activity_date, first_challenge_id, first_history_id, completed_at
    ) VALUES (?, ?, ?, ?, ?, ?)`
  );

  for (const h of historyRows) {
    const dt = new Date(h.completed_at);
    if (!Number.isFinite(dt.getTime())) continue;
    const p = getDailyPeriodInfo(dt, timezone);
    await insert.run(
      `strk_${crypto.randomUUID().slice(0, 12)}`,
      userId,
      p.periodKey,
      h.challenge_id,
      h.id,
      h.completed_at
    );
  }
}

async function getCompletedDateSetForUser(
  db: AsyncDatabase,
  userId: string,
  timezone: string,
  excludeHistoryId?: string
): Promise<Set<string>> {
  await backfillUserStreakDaysFromHistory(db, userId, timezone, excludeHistoryId);
  const rows = await db
    .prepare(
      "SELECT activity_date FROM user_streak_days WHERE user_id = ? ORDER BY activity_date ASC"
    )
    .all(userId) as { activity_date: string }[];
  return new Set(rows.map((r) => String(r.activity_date)));
}

/**
 * Reads authoritative Daily Streak state for a user in server timezone (Asia/Jakarta WIB).
 * Automatically reflects expired streaks (currentStreak = 0) if user missed yesterday,
 * keeps streak alive & awaiting today's completion if active yesterday, and marks activeToday = true when lit.
 */
export async function getUserStreakState(
  userId: string,
  nowDate: Date = new Date()
): Promise<UserStreakState> {
  const db = await getDb();
  const settings = await readDailyQuestSettingsFromDb(db);
  if (!userId || userId === "guest") {
    return buildGuestStreakState(nowDate, settings.timezone);
  }

  const period = getDailyPeriodInfo(nowDate, settings.timezone);
  const completedSet = await getCompletedDateSetForUser(db, userId, period.timezone);
  const computed = computeStreakFromDates(completedSet, period.periodKey);

  // Sync authoritative current_streak & longest_streak back to users table if out of sync
  const userRow = await db
    .prepare(
      "SELECT current_streak, longest_streak, last_streak_date FROM users WHERE id = ? LIMIT 1"
    )
    .get(userId) as
    | {
        current_streak: number;
        longest_streak?: number;
        last_streak_date?: string | null;
      }
    | undefined;

  if (userRow) {
    const bestLongest = Math.max(
      Number(userRow.longest_streak || 0),
      computed.longestStreak
    );
    if (
      Number(userRow.current_streak || 0) !== computed.currentStreak ||
      Number(userRow.longest_streak || 0) !== bestLongest ||
      (userRow.last_streak_date || null) !== computed.lastActiveDate
    ) {
      await db.prepare(
        `UPDATE users
         SET current_streak = ?, longest_streak = ?, last_streak_date = ?
         WHERE id = ?`
      ).run(
        computed.currentStreak,
        bestLongest,
        computed.lastActiveDate,
        userId
      );
    }
  }

  return {
    currentStreak: computed.currentStreak,
    longestStreak: Math.max(
      Number(userRow?.longest_streak || 0),
      computed.longestStreak
    ),
    activeToday: computed.activeToday,
    lastActiveDate: computed.lastActiveDate,
    todayKey: period.periodKey,
    timezone: period.timezone,
    nextResetAt: period.nextResetAt,
    weekDays: buildCurrentWeekDays(completedSet, period.periodKey),
  };
}

/**
 * Executed INSIDE `completeChallengeAndAwardXp`'s BEGIN IMMEDIATE transaction.
 * When a user finishes a feed/Challenge on a day they hadn't completed yet:
 * - Inserts into `user_streak_days` (UNIQUE user_id, activity_date)
 * - Computes new consecutive streak (+1 if yesterday was active, or 1 if starting/reigniting)
 * - Updates users.current_streak, longest_streak, last_streak_date
 * - Returns `litNow: true` so the UI immediately plays the Streak Ignition animation!
 */
async function recordStreakActivityTx(
  db: AsyncDatabase,
  input: {
    userId: string;
    challengeId: string;
    historyId: string;
    completedAtIso: string;
  }
): Promise<StreakUpdateResult> {
  const settings = await readDailyQuestSettingsFromDb(db);
  const completedDate = new Date(input.completedAtIso);
  const period = getDailyPeriodInfo(
    Number.isFinite(completedDate.getTime()) ? completedDate : new Date(),
    settings.timezone
  );

  const beforeSet = await getCompletedDateSetForUser(
    db,
    input.userId,
    period.timezone,
    input.historyId
  );
  const beforeCalc = computeStreakFromDates(beforeSet, period.periodKey);

  const insertRes = await db
    .prepare(
      `INSERT OR IGNORE INTO user_streak_days (
        id, user_id, activity_date, first_challenge_id, first_history_id, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      `strk_${crypto.randomUUID().slice(0, 12)}`,
      input.userId,
      period.periodKey,
      input.challengeId,
      input.historyId,
      input.completedAtIso
    );

  const litNow = Number(insertRes.changes || 0) === 1;
  if (litNow) {
    beforeSet.add(period.periodKey);
  }

  const afterCalc = computeStreakFromDates(beforeSet, period.periodKey);
  const userRow = await db
    .prepare("SELECT longest_streak FROM users WHERE id = ? LIMIT 1")
    .get(input.userId) as { longest_streak?: number } | undefined;

  const nextLongest = Math.max(
    Number(userRow?.longest_streak || 0),
    afterCalc.longestStreak
  );

  await db.prepare(
    `UPDATE users
     SET current_streak = ?, longest_streak = ?, last_streak_date = ?
     WHERE id = ?`
  ).run(
    afterCalc.currentStreak,
    nextLongest,
    afterCalc.lastActiveDate,
    input.userId
  );

  return {
    litNow,
    previousStreak: beforeCalc.currentStreak,
    currentStreak: afterCalc.currentStreak,
    longestStreak: nextLongest,
    activityDate: period.periodKey,
    weekDays: buildCurrentWeekDays(beforeSet, period.periodKey),
  };
}

// ============================================================================
// INTERACTIVE ONBOARDING TUTORIAL
// ============================================================================

export async function getUserTutorialState(userId: string): Promise<UserTutorialState> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT * FROM user_tutorials WHERE user_id = ? LIMIT 1")
    .get(userId) as Record<string, unknown> | undefined;

  if (!row) {
    return {
      user_id: userId,
      status: "not_started",
      current_step: 0,
      started_at: null,
      completed_at: null,
      updated_at: new Date().toISOString(),
    };
  }

  return {
    user_id: String(row.user_id),
    status: String(row.status) as TutorialStatus,
    current_step: Number(row.current_step || 0),
    started_at: row.started_at ? String(row.started_at) : null,
    completed_at: row.completed_at ? String(row.completed_at) : null,
    updated_at: String(row.updated_at),
  };
}

export async function updateUserTutorialState(
  userId: string,
  input: {
    action: "start" | "restart" | "progress" | "skip" | "complete";
    current_step?: number;
  }
): Promise<UserTutorialState> {
  const db = await getDb();
  const existing = await getUserTutorialState(userId);
  const now = new Date().toISOString();

  let nextStatus: TutorialStatus = existing.status;
  let nextStep =
    input.current_step !== undefined
      ? Math.max(0, input.current_step)
      : existing.current_step;
  let nextStartedAt = existing.started_at;
  let nextCompletedAt = existing.completed_at;

  if (input.action === "start") {
    nextStatus = "in_progress";
    nextStartedAt = existing.started_at || now;
    nextCompletedAt = null;
  } else if (input.action === "restart") {
    nextStatus = "in_progress";
    nextStep = 0;
    nextStartedAt = now;
    nextCompletedAt = null;
  } else if (input.action === "progress") {
    nextStatus = "in_progress";
    nextStartedAt = existing.started_at || now;
  } else if (input.action === "skip") {
    nextStatus = "skipped";
    nextStartedAt = existing.started_at || now;
  } else if (input.action === "complete") {
    nextStatus = "completed";
    nextStartedAt = existing.started_at || now;
    nextCompletedAt = now;
  }

  await db.prepare(
    `INSERT INTO user_tutorials (
      user_id, status, current_step, started_at, completed_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      status = excluded.status,
      current_step = excluded.current_step,
      started_at = excluded.started_at,
      completed_at = excluded.completed_at,
      updated_at = excluded.updated_at`
  ).run(
    userId,
    nextStatus,
    nextStep,
    nextStartedAt,
    nextCompletedAt,
    now
  );

  return await getUserTutorialState(userId);
}
