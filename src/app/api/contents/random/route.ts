import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Returns a random published, admin-authored content item for the "Cari Kasus" rolling roulette.
 * Supports optional `?exclude=<id>` so re-rolling avoids immediately repeating the same post when others exist.
 */
export async function GET(request: Request) {
  const db = await getDb();
  const url = new URL(request.url);
  const excludeId = url.searchParams.get("exclude")?.trim() || "";

  let row = (
    excludeId
      ? await db
          .prepare(
            `SELECT c.id, c.title, c.creator_name, c.thumbnail_url, c.instagram_url,
                    c.difficulty, c.context, c.xp_reward,
                    COALESCE(cat.name, 'General') AS category_name
             FROM contents c
             INNER JOIN users u ON u.id = c.created_by
             LEFT JOIN categories cat ON cat.id = c.category_id
             WHERE c.status = 'published'
               AND u.role IN ('admin', 'super_admin')
               AND c.id != ?
             ORDER BY RANDOM()
             LIMIT 1`
          )
          .get(excludeId)
      : undefined
  ) as Record<string, unknown> | undefined;

  if (!row) {
    row = (await db
      .prepare(
        `SELECT c.id, c.title, c.creator_name, c.thumbnail_url, c.instagram_url,
                c.difficulty, c.context, c.xp_reward,
                COALESCE(cat.name, 'General') AS category_name
         FROM contents c
         INNER JOIN users u ON u.id = c.created_by
         LEFT JOIN categories cat ON cat.id = c.category_id
         WHERE c.status = 'published' AND u.role IN ('admin', 'super_admin')
         ORDER BY RANDOM()
         LIMIT 1`
      )
      .get()) as Record<string, unknown> | undefined;
  }

  if (!row) {
    return NextResponse.json(
      { error: "Belum ada studi kasus yang dipublikasikan." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    {
      id: String(row.id),
      title: String(row.title),
      creator_name: String(row.creator_name || "Scrolio"),
      thumbnail_url: String(row.thumbnail_url || ""),
      instagram_url: String(row.instagram_url || ""),
      difficulty: String(row.difficulty || "Beginner"),
      context: String(row.context || ""),
      xp_reward: Number(row.xp_reward || 100),
      category_name: String(row.category_name || "General"),
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
