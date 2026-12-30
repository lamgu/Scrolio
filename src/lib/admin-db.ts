import crypto from "node:crypto";
import {
  getDb,
  listUserChallengeHistory,
  normalizeAvatarUrl,
  updateUserProfile,
} from "./db";
import { isAdminRole, isSuperAdminRole, normalizeUserRole } from "./rbac";
import type {
  AdminActivityItem,
  AdminAuditLogItem,
  AdminEvaluationItem,
  AdminOverviewData,
  AdminUserDetail,
  AdminUserListItem,
  CriterionEvaluationItem,
  MainUserLevel,
  PublicUser,
} from "./types";

function parseJsonArray<T>(raw: unknown): T[] {
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function mapAdminUserRow(row: Record<string, unknown>): AdminUserListItem {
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
    skill_level: (row.progress_level
      ? String(row.progress_level)
      : String(row.skill_level || "Beginner")) as MainUserLevel,
    total_xp: xpSum,
    current_streak: Number(row.current_streak || 0),
    is_active: row.is_active === undefined ? true : Boolean(row.is_active),
    created_at: String(row.created_at || ""),
    last_activity_at: row.last_activity_at ? String(row.last_activity_at) : null,
    challenges_count: Number(row.challenges_count || 0),
    evaluations_count: Number(row.evaluations_count || 0),
  };
}

function mapEvaluationRow(row: Record<string, unknown>): AdminEvaluationItem {
  return {
    id: String(row.id),
    session_id: String(row.session_id),
    user_id: String(row.user_id),
    user_name: String(row.user_name || "Pengguna"),
    user_email: String(row.user_email || ""),
    challenge_id: String(row.challenge_id),
    content_title: String(row.content_title || row.challenge_id),
    competency: String(
      row.competency || "understanding-problems"
    ) as AdminEvaluationItem["competency"],
    final_score: Number(row.final_score || 0),
    feedback: String(row.feedback || ""),
    evaluation_status: String(row.evaluation_status || "completed"),
    evaluation_source: String(row.evaluation_source || "ai_assessment"),
    model_used: String(row.model_used || ""),
    component_scores: parseJsonArray<CriterionEvaluationItem>(
      row.component_scores_json
    ),
    created_at: String(row.created_at || ""),
  };
}

// ============================================================================
// AUDIT LOG
// ============================================================================

export async function recordAdminAuditLog(input: {
  admin: PublicUser;
  action: AdminAuditLogItem["action"];
  targetUserId: string;
  targetUserEmail: string;
  targetUserName: string;
  status: AdminAuditLogItem["status"];
  details: string;
}): Promise<void> {
  const db = await getDb();
  const id = `aud_${crypto.randomUUID().slice(0, 12)}`;
  await db.prepare(
    `INSERT INTO admin_audit_logs (
      id, admin_id, admin_name, admin_email, action,
      target_user_id, target_user_email, target_user_name, status, details
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.admin.id,
    input.admin.display_name,
    input.admin.email,
    input.action,
    input.targetUserId,
    input.targetUserEmail,
    input.targetUserName,
    input.status,
    input.details.slice(0, 500)
  );
}

export async function listAdminAuditLogs(filter: {
  search?: string;
  action?: string;
  page?: number;
  limit?: number;
}): Promise<{ items: AdminAuditLogItem[]; total: number }> {
  const db = await getDb();
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filter.action && filter.action !== "all") {
    conditions.push("action = ?");
    params.push(filter.action);
  }

  if (filter.search && filter.search.trim()) {
    const q = `%${filter.search.trim()}%`;
    conditions.push(
      "(admin_name LIKE ? OR admin_email LIKE ? OR target_user_name LIKE ? OR target_user_email LIKE ? OR details LIKE ?)"
    );
    params.push(q, q, q, q, q);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const countRow = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM admin_audit_logs ${where}`)
    .get(...params) as { cnt?: number };

  const limit = Math.min(Math.max(filter.limit ?? 15, 1), 100);
  const page = Math.max(filter.page ?? 1, 1);
  const offset = (page - 1) * limit;

  const rows = await db
    .prepare(
      `SELECT * FROM admin_audit_logs ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset) as Record<string, unknown>[];

  return {
    total: Number(countRow?.cnt || 0),
    items: rows.map((r) => ({
      id: String(r.id),
      admin_id: String(r.admin_id),
      admin_name: String(r.admin_name),
      admin_email: String(r.admin_email),
      action: String(r.action) as AdminAuditLogItem["action"],
      target_user_id: String(r.target_user_id),
      target_user_email: String(r.target_user_email),
      target_user_name: String(r.target_user_name),
      status: String(r.status) as AdminAuditLogItem["status"],
      details: String(r.details || ""),
      created_at: String(r.created_at || ""),
    })),
  };
}

// ============================================================================
// ADMIN OVERVIEW (Actual DB Data)
// ============================================================================

export async function getAdminOverviewData(): Promise<AdminOverviewData> {
  const db = await getDb();

  const userStats = await db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active,
        SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) AS inactive
       FROM users`
    )
    .get() as Record<string, unknown>;

  const contentStats = await db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published,
        SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS draft
       FROM contents`
    )
    .get() as Record<string, unknown>;

  const catRow = await db
    .prepare("SELECT COUNT(*) AS cnt FROM categories")
    .get() as { cnt?: number };

  const challengeRow = await db
    .prepare("SELECT COUNT(*) AS cnt FROM challenge_history")
    .get() as { cnt?: number };

  const evalStats = await db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        AVG(CASE WHEN competency = 'understanding-problems' THEN final_score END) AS avg_up,
        AVG(CASE WHEN competency = 'analyzing-perspectives' THEN final_score END) AS avg_ap,
        AVG(CASE WHEN competency = 'speaking' THEN final_score END) AS avg_sp
       FROM assessment_results`
    )
    .get() as Record<string, unknown>;

  const active24hRow = await db
    .prepare(
      `SELECT COUNT(DISTINCT user_id) AS cnt FROM challenge_sessions
       WHERE datetime(updated_at) >= datetime('now', '-1 day')`
    )
    .get() as { cnt?: number };

  const active7dRow = await db
    .prepare(
      `SELECT COUNT(DISTINCT user_id) AS cnt FROM challenge_sessions
       WHERE datetime(updated_at) >= datetime('now', '-7 days')`
    )
    .get() as { cnt?: number };

  const challenges7dRow = await db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM challenge_history
       WHERE datetime(completed_at) >= datetime('now', '-7 days')`
    )
    .get() as { cnt?: number };

  const evaluations7dRow = await db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM assessment_results
       WHERE datetime(created_at) >= datetime('now', '-7 days')`
    )
    .get() as { cnt?: number };

  const { items: recentUsers } = await listAdminUsers({ page: 1, limit: 5 });
  const { items: recentActivities } = await listAdminActivities({
    period: "all",
    page: 1,
    limit: 6,
  });
  const { items: recentEvaluations } = await listAdminEvaluations({
    page: 1,
    limit: 5,
  });

  return {
    stats: {
      totalUsers: Number(userStats?.total || 0),
      activeUsers: Number(userStats?.active || 0),
      inactiveUsers: Number(userStats?.inactive || 0),
      totalContent: Number(contentStats?.total || 0),
      publishedContent: Number(contentStats?.published || 0),
      draftContent: Number(contentStats?.draft || 0),
      totalCategories: Number(catRow?.cnt || 0),
      totalChallenges: Number(challengeRow?.cnt || 0),
      totalEvaluations: Number(evalStats?.total || 0),
    },
    recentUsers,
    recentActivities,
    evaluationOverview: {
      averageUnderstanding: Math.round(Number(evalStats?.avg_up || 0)),
      averageAnalyzing: Math.round(Number(evalStats?.avg_ap || 0)),
      averageSpeaking: Math.round(Number(evalStats?.avg_sp || 0)),
      totalEvaluations: Number(evalStats?.total || 0),
      recentEvaluations,
    },
    activitySummary: {
      activeLast24h: Number(active24hRow?.cnt || 0),
      activeLast7d: Number(active7dRow?.cnt || 0),
      challengesCompleted7d: Number(challenges7dRow?.cnt || 0),
      evaluations7d: Number(evaluations7dRow?.cnt || 0),
    },
  };
}

// ============================================================================
// USER MANAGEMENT
// ============================================================================

const USER_BASE_SELECT = `
  SELECT
    u.*,
    up.current_level AS progress_level,
    up.xp_understanding,
    up.xp_analyzing,
    up.xp_speaking,
    (
      SELECT MAX(ts) FROM (
        SELECT MAX(cs.updated_at) AS ts FROM challenge_sessions cs WHERE cs.user_id = u.id
        UNION ALL
        SELECT MAX(ch.completed_at) AS ts FROM challenge_history ch WHERE ch.user_id = u.id
      )
    ) AS last_activity_at,
    (SELECT COUNT(*) FROM challenge_history ch WHERE ch.user_id = u.id) AS challenges_count,
    (SELECT COUNT(*) FROM assessment_results ar WHERE ar.user_id = u.id) AS evaluations_count
  FROM users u
  LEFT JOIN user_progress up ON up.user_id = u.id
`;

export async function listAdminUsers(filter: {
  search?: string;
  skillLevel?: string;
  status?: string;
  activity?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}): Promise<{ items: AdminUserListItem[]; total: number }> {
  const db = await getDb();
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filter.search && filter.search.trim()) {
    const q = `%${filter.search.trim()}%`;
    conditions.push("(u.display_name LIKE ? OR u.email LIKE ? OR u.username LIKE ?)");
    params.push(q, q, q);
  }

  if (filter.skillLevel && filter.skillLevel !== "all") {
    conditions.push("COALESCE(up.current_level, u.skill_level) = ?");
    params.push(filter.skillLevel);
  }

  if (filter.status === "active") {
    conditions.push("u.is_active = 1");
  } else if (filter.status === "inactive") {
    conditions.push("u.is_active = 0");
  }

  if (filter.activity === "active_7d") {
    conditions.push(
      `EXISTS (
        SELECT 1 FROM challenge_sessions cs
        WHERE cs.user_id = u.id AND datetime(cs.updated_at) >= datetime('now', '-7 days')
      )`
    );
  } else if (filter.activity === "inactive_7d") {
    conditions.push(
      `NOT EXISTS (
        SELECT 1 FROM challenge_sessions cs
        WHERE cs.user_id = u.id AND datetime(cs.updated_at) >= datetime('now', '-7 days')
      )`
    );
  } else if (filter.activity === "has_challenges") {
    conditions.push(
      "EXISTS (SELECT 1 FROM challenge_history ch WHERE ch.user_id = u.id)"
    );
  }

  if (filter.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(filter.dateFrom)) {
    conditions.push("date(u.created_at) >= date(?)");
    params.push(filter.dateFrom);
  }

  if (filter.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(filter.dateTo)) {
    conditions.push("date(u.created_at) <= date(?)");
    params.push(filter.dateTo);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const countRow = await db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM users u LEFT JOIN user_progress up ON up.user_id = u.id ${where}`
    )
    .get(...params) as { cnt?: number };

  const limit = Math.min(Math.max(filter.limit ?? 10, 1), 100);
  const page = Math.max(filter.page ?? 1, 1);
  const offset = (page - 1) * limit;

  const rows = await db
    .prepare(
      `${USER_BASE_SELECT} ${where} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset) as Record<string, unknown>[];

  return {
    total: Number(countRow?.cnt || 0),
    items: rows.map(mapAdminUserRow),
  };
}

export async function getAdminUserDetail(userId: string): Promise<AdminUserDetail | null> {
  const db = await getDb();
  const row = await db
    .prepare(`${USER_BASE_SELECT} WHERE u.id = ? LIMIT 1`)
    .get(userId) as Record<string, unknown> | undefined;

  if (!row) return null;

  const user = mapAdminUserRow(row);
  const challengeHistory = await listUserChallengeHistory(userId, 50);
  const { items: evaluations } = await listAdminEvaluations({
    userId,
    page: 1,
    limit: 50,
  });
  const { items: activities } = await listAdminActivities({
    userId,
    period: "all",
    page: 1,
    limit: 50,
  });

  // Pull per-map XP directly from learning_map_progress with fallback to user_progress columns
  const mapRows = await db
    .prepare(
      "SELECT map_id, total_xp FROM learning_map_progress WHERE user_id = ?"
    )
    .all(userId) as { map_id: string; total_xp: number }[];

  const mapXpLookup: Record<string, number> = {};
  for (const r of mapRows) {
    mapXpLookup[r.map_id] = Number(r.total_xp || 0);
  }

  const xpByMap = {
    "understanding-problems":
      mapXpLookup["understanding-problems"] ??
      Number(row.xp_understanding || 0),
    "analyzing-perspectives":
      mapXpLookup["analyzing-perspectives"] ??
      Number(row.xp_analyzing || 0),
    speaking: mapXpLookup.speaking ?? Number(row.xp_speaking || 0),
  };

  const favoriteSocials = parseJsonArray<
    AdminUserDetail["profile"]["favorite_social_media"][number]
  >(row.favorite_social_media);

  return {
    user,
    profile: {
      preferred_language: row.preferred_language === "en" ? "en" : "id",
      gender:
        row.gender === "male" ||
        row.gender === "female" ||
        row.gender === "other"
          ? row.gender
          : null,
      birth_year:
        row.birth_year !== null && row.birth_year !== undefined
          ? Number(row.birth_year)
          : null,
      email_verified: Boolean(row.email_verified),
      onboarding_completed: Boolean(row.onboarding_completed),
      favorite_social_media: favoriteSocials,
      daily_social_media_duration: row.daily_social_media_duration
        ? (String(
            row.daily_social_media_duration
          ) as AdminUserDetail["profile"]["daily_social_media_duration"])
        : null,
      discovery_source: row.discovery_source
        ? (String(
            row.discovery_source
          ) as AdminUserDetail["profile"]["discovery_source"])
        : null,
    },
    xpByMap,
    challengeHistory,
    evaluations,
    activities,
  };
}

export async function adminUpdateUser(
  actor: PublicUser,
  targetUserId: string,
  patch: {
    display_name?: string;
    username?: string;
    skill_level?: MainUserLevel;
    is_active?: boolean;
  }
): Promise<{ ok: true; user: AdminUserListItem } | { ok: false; status: number; error: string }> {
  const db = await getDb();
  const targetRow = await db
    .prepare(`${USER_BASE_SELECT} WHERE u.id = ? LIMIT 1`)
    .get(targetUserId) as Record<string, unknown> | undefined;

  if (!targetRow) {
    return { ok: false, status: 404, error: "Pengguna tidak ditemukan." };
  }

  const target = mapAdminUserRow(targetRow);

  // Protect Super Admin / other Admins from non-super-admin modifications
  if (isSuperAdminRole(target.role) && !isSuperAdminRole(actor.role)) {
    await recordAdminAuditLog({
      admin: actor,
      action: "user_updated",
      targetUserId: target.id,
      targetUserEmail: target.email,
      targetUserName: target.display_name,
      status: "denied",
      details: "Admin mencoba mengubah akun Super Admin.",
    });
    return {
      ok: false,
      status: 403,
      error: "Anda tidak memiliki izin untuk mengubah akun Super Admin.",
    };
  }

  if (
    isAdminRole(target.role) &&
    target.id !== actor.id &&
    !isSuperAdminRole(actor.role)
  ) {
    await recordAdminAuditLog({
      admin: actor,
      action: "user_updated",
      targetUserId: target.id,
      targetUserEmail: target.email,
      targetUserName: target.display_name,
      status: "denied",
      details: "Admin mencoba mengubah akun Admin lain.",
    });
    return {
      ok: false,
      status: 403,
      error: "Admin tidak diizinkan mengubah akun Admin lain.",
    };
  }

  if (patch.is_active === false && target.id === actor.id) {
    return {
      ok: false,
      status: 400,
      error: "Anda tidak dapat menonaktifkan akun Anda sendiri.",
    };
  }

  if (patch.username !== undefined) {
    const conflict = await db
      .prepare(
        "SELECT 1 FROM users WHERE lower(username) = lower(?) AND id != ? LIMIT 1"
      )
      .get(patch.username.trim().toLowerCase(), targetUserId);
    if (conflict) {
      return {
        ok: false,
        status: 409,
        error: "Username sudah digunakan oleh akun lain.",
      };
    }
  }

  if (
    patch.display_name !== undefined ||
    patch.username !== undefined ||
    patch.skill_level !== undefined
  ) {
    await updateUserProfile(targetUserId, {
      display_name: patch.display_name,
      username: patch.username,
      skill_level: patch.skill_level,
    });
  }

  if (patch.is_active !== undefined && patch.is_active !== target.is_active) {
    await db.prepare("UPDATE users SET is_active = ? WHERE id = ?").run(
      patch.is_active ? 1 : 0,
      targetUserId
    );
  }

  const updatedRow = await db
    .prepare(`${USER_BASE_SELECT} WHERE u.id = ? LIMIT 1`)
    .get(targetUserId) as Record<string, unknown>;
  const updated = mapAdminUserRow(updatedRow);

  const action: AdminAuditLogItem["action"] =
    patch.is_active === true && !target.is_active
      ? "user_activated"
      : patch.is_active === false && target.is_active
      ? "user_deactivated"
      : "user_updated";

  const changedFields: string[] = [];
  if (patch.display_name !== undefined && patch.display_name !== target.display_name) {
    changedFields.push(`nama: "${target.display_name}" -> "${updated.display_name}"`);
  }
  if (patch.username !== undefined && patch.username !== target.username) {
    changedFields.push(`username: @${target.username} -> @${updated.username}`);
  }
  if (patch.skill_level !== undefined && patch.skill_level !== target.skill_level) {
    changedFields.push(`level: ${target.skill_level} -> ${updated.skill_level}`);
  }
  if (patch.is_active !== undefined && patch.is_active !== target.is_active) {
    changedFields.push(patch.is_active ? "status: diaktifkan" : "status: dinonaktifkan");
  }

  await recordAdminAuditLog({
    admin: actor,
    action,
    targetUserId: updated.id,
    targetUserEmail: updated.email,
    targetUserName: updated.display_name,
    status: "success",
    details: changedFields.join("; ") || "Profil pengguna diperbarui.",
  });

  return { ok: true, user: updated };
}

export async function adminDeleteUser(
  actor: PublicUser,
  targetUserId: string
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const db = await getDb();
  const targetRow = await db
    .prepare(`${USER_BASE_SELECT} WHERE u.id = ? LIMIT 1`)
    .get(targetUserId) as Record<string, unknown> | undefined;

  if (!targetRow) {
    return { ok: false, status: 404, error: "Pengguna tidak ditemukan." };
  }

  const target = mapAdminUserRow(targetRow);

  if (target.id === actor.id) {
    return {
      ok: false,
      status: 400,
      error: "Anda tidak dapat menghapus akun Anda sendiri.",
    };
  }

  if (isAdminRole(target.role)) {
    await recordAdminAuditLog({
      admin: actor,
      action: "user_deleted",
      targetUserId: target.id,
      targetUserEmail: target.email,
      targetUserName: target.display_name,
      status: "denied",
      details: `Penghapusan akun ${target.role} ditolak oleh kebijakan keamanan.`,
    });
    return {
      ok: false,
      status: 403,
      error: "Akun Admin dan Super Admin tidak boleh dihapus.",
    };
  }

  const res = await db.prepare("DELETE FROM users WHERE id = ? AND role = 'user'").run(targetUserId);
  if (Number(res.changes || 0) === 0) {
    return { ok: false, status: 404, error: "Gagal menghapus akun pengguna." };
  }

  await recordAdminAuditLog({
    admin: actor,
    action: "user_deleted",
    targetUserId: target.id,
    targetUserEmail: target.email,
    targetUserName: target.display_name,
    status: "success",
    details: `Akun pengguna biasa (@${target.username}) dihapus permanen.`,
  });

  return { ok: true };
}

// ============================================================================
// USER ACTIVITY MONITORING
// ============================================================================

export async function listAdminActivities(filter: {
  search?: string;
  period?: string;
  userId?: string;
  page?: number;
  limit?: number;
}): Promise<{ items: AdminActivityItem[]; total: number }> {
  const db = await getDb();
  const outerConditions: string[] = [];
  const params: (string | number)[] = [];

  if (filter.userId) {
    outerConditions.push("act.user_id = ?");
    params.push(filter.userId);
  }

  if (filter.period === "today") {
    outerConditions.push("date(act.created_at) = date('now')");
  } else if (filter.period === "7d") {
    outerConditions.push("datetime(act.created_at) >= datetime('now', '-7 days')");
  } else if (filter.period === "30d") {
    outerConditions.push("datetime(act.created_at) >= datetime('now', '-30 days')");
  }

  if (filter.search && filter.search.trim()) {
    const q = `%${filter.search.trim()}%`;
    outerConditions.push(
      "(act.user_name LIKE ? OR act.user_email LIKE ? OR act.title LIKE ? OR act.detail LIKE ?)"
    );
    params.push(q, q, q, q);
  }

  const unionSql = `
    SELECT
      'ses_' || cs.id AS id,
      cs.user_id AS user_id,
      u.display_name AS user_name,
      u.email AS user_email,
      u.avatar_url AS user_avatar,
      'challenge_started' AS activity_type,
      COALESCE(c.title, cs.challenge_id) AS title,
      'Membuka tantangan (' || cs.selected_level || ', status: ' || cs.session_status || ')' AS detail,
      cs.started_at AS created_at
    FROM challenge_sessions cs
    JOIN users u ON u.id = cs.user_id
    LEFT JOIN contents c ON c.id = cs.challenge_id

    UNION ALL

    SELECT
      'ch_' || ch.id AS id,
      ch.user_id AS user_id,
      u.display_name AS user_name,
      u.email AS user_email,
      u.avatar_url AS user_avatar,
      'challenge_completed' AS activity_type,
      COALESCE(c.title, ch.challenge_id) AS title,
      'Menyelesaikan tantangan +' || (ch.xp_understanding + ch.xp_analyzing + ch.xp_speaking) || ' XP' AS detail,
      ch.completed_at AS created_at
    FROM challenge_history ch
    JOIN users u ON u.id = ch.user_id
    LEFT JOIN contents c ON c.id = ch.challenge_id

    UNION ALL

    SELECT
      'ev_' || ar.id AS id,
      ar.user_id AS user_id,
      u.display_name AS user_name,
      u.email AS user_email,
      u.avatar_url AS user_avatar,
      'evaluation' AS activity_type,
      COALESCE(c.title, ar.challenge_id) AS title,
      'Evaluasi ' || ar.competency || ' — Skor ' || ar.final_score || '/100' AS detail,
      ar.created_at AS created_at
    FROM assessment_results ar
    JOIN users u ON u.id = ar.user_id
    LEFT JOIN contents c ON c.id = ar.challenge_id

    UNION ALL

    SELECT
      'reg_' || u.id AS id,
      u.id AS user_id,
      u.display_name AS user_name,
      u.email AS user_email,
      u.avatar_url AS user_avatar,
      'account_created' AS activity_type,
      'Registrasi Akun' AS title,
      'Bergabung ke Scrolio (@' || u.username || ')' AS detail,
      u.created_at AS created_at
    FROM users u
  `;

  const where =
    outerConditions.length > 0 ? `WHERE ${outerConditions.join(" AND ")}` : "";

  const countRow = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM (${unionSql}) AS act ${where}`)
    .get(...params) as { cnt?: number };

  const limit = Math.min(Math.max(filter.limit ?? 15, 1), 100);
  const page = Math.max(filter.page ?? 1, 1);
  const offset = (page - 1) * limit;

  const rows = await db
    .prepare(
      `SELECT * FROM (${unionSql}) AS act ${where} ORDER BY datetime(act.created_at) DESC LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset) as Record<string, unknown>[];

  return {
    total: Number(countRow?.cnt || 0),
    items: rows.map((r) => ({
      id: String(r.id),
      user_id: String(r.user_id),
      user_name: String(r.user_name || "Pengguna"),
      user_email: String(r.user_email || ""),
      user_avatar: normalizeAvatarUrl(r.user_avatar),
      activity_type: String(
        r.activity_type
      ) as AdminActivityItem["activity_type"],
      title: String(r.title || ""),
      detail: String(r.detail || ""),
      created_at: String(r.created_at || ""),
    })),
  };
}

// ============================================================================
// EVALUATION MONITORING (Read-Only Integrity)
// ============================================================================

export async function listAdminEvaluations(filter: {
  search?: string;
  userId?: string;
  competency?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}): Promise<{ items: AdminEvaluationItem[]; total: number }> {
  const db = await getDb();
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filter.userId) {
    conditions.push("ar.user_id = ?");
    params.push(filter.userId);
  }

  if (filter.competency && filter.competency !== "all") {
    conditions.push("ar.competency = ?");
    params.push(filter.competency);
  }

  if (filter.search && filter.search.trim()) {
    const q = `%${filter.search.trim()}%`;
    conditions.push(
      "(u.display_name LIKE ? OR u.email LIKE ? OR COALESCE(c.title, ar.challenge_id) LIKE ?)"
    );
    params.push(q, q, q);
  }

  if (filter.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(filter.dateFrom)) {
    conditions.push("date(ar.created_at) >= date(?)");
    params.push(filter.dateFrom);
  }

  if (filter.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(filter.dateTo)) {
    conditions.push("date(ar.created_at) <= date(?)");
    params.push(filter.dateTo);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const countRow = await db
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM assessment_results ar
       JOIN users u ON u.id = ar.user_id
       LEFT JOIN contents c ON c.id = ar.challenge_id
       ${where}`
    )
    .get(...params) as { cnt?: number };

  const limit = Math.min(Math.max(filter.limit ?? 12, 1), 100);
  const page = Math.max(filter.page ?? 1, 1);
  const offset = (page - 1) * limit;

  const rows = await db
    .prepare(
      `SELECT ar.*, u.display_name AS user_name, u.email AS user_email,
              COALESCE(c.title, ar.challenge_id) AS content_title
       FROM assessment_results ar
       JOIN users u ON u.id = ar.user_id
       LEFT JOIN contents c ON c.id = ar.challenge_id
       ${where}
       ORDER BY datetime(ar.created_at) DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset) as Record<string, unknown>[];

  return {
    total: Number(countRow?.cnt || 0),
    items: rows.map(mapEvaluationRow),
  };
}
