import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { createContent, listContents } from "@/lib/db";
import { contentInputSchema } from "@/lib/types";
import { parseInstagramUrl } from "@/lib/instagram";

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get("status") || "all";
  const category = searchParams.get("category") || "all";
  const difficulty = searchParams.get("difficulty") || "all";
  const search = searchParams.get("search") || "";

  const status =
    statusParam === "published" || statusParam === "draft" ? statusParam : "all";

  const result = await listContents({
    status,
    category,
    difficulty,
    search,
    limit: 100,
    offset: 0,
  });

  return NextResponse.json(result);
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = contentInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Data konten tidak valid.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const ig = parseInstagramUrl(parsed.data.instagram_url);
    if (!ig.valid || !ig.canonicalUrl) {
      return NextResponse.json(
        { error: "URL Instagram tidak valid. Gunakan link postingan/reel Instagram publik." },
        { status: 400 }
      );
    }

    const created = await createContent({
      ...parsed.data,
      instagram_url: ig.canonicalUrl,
      created_by: auth.user.id,
    });

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal menyimpan konten baru.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
