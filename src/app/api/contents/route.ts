import { NextResponse } from "next/server";
import { listContents } from "@/lib/db";

const DEFAULT_FEED_LIMIT = 3;
const MAX_FEED_LIMIT = 5;

/**
 * Public / User Discover Feed endpoint.
 * Strictly returns ONLY published contents authored & sorted by Admin.
 * Capped at max 5 posts per request to keep the feed fast and lightweight.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category") || "all";
  const difficulty = searchParams.get("difficulty") || "all";
  const search = searchParams.get("search") || "";
  const rawLimit = Number(searchParams.get("limit") || DEFAULT_FEED_LIMIT);
  const offset = Math.max(0, Number(searchParams.get("offset") || 0));

  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(rawLimit, 1), MAX_FEED_LIMIT)
    : DEFAULT_FEED_LIMIT;

  const result = await listContents({
    status: "published",
    adminAuthoredOnly: true,
    category,
    difficulty,
    search,
    limit,
    offset,
  });

  return NextResponse.json({
    items: result.items,
    total: result.total,
    hasMore: offset + result.items.length < result.total,
  });
}
