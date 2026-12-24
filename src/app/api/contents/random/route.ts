import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

/**
 * Returns a random published, admin-authored content ID for the "Cari Kasus" quick study button.
 */
export async function GET() {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT c.id, c.title
       FROM contents c
       INNER JOIN users u ON u.id = c.created_by
       WHERE c.status = 'published' AND u.role IN ('admin', 'super_admin')
       ORDER BY RANDOM()
       LIMIT 1`
    )
    .get() as { id: string; title: string } | undefined;

  if (!row) {
    return NextResponse.json(
      { error: "Belum ada studi kasus yang dipublikasikan." },
      { status: 404 }
    );
  }

  return NextResponse.json({ id: row.id, title: row.title });
}
