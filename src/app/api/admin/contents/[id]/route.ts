import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { deleteContent, getContentById, updateContent } from "@/lib/db";
import { contentPatchSchema } from "@/lib/types";
import { parseInstagramUrl } from "@/lib/instagram";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const item = await getContentById(id, false);
  if (!item) {
    return NextResponse.json({ error: "Konten tidak ditemukan." }, { status: 404 });
  }
  return NextResponse.json({ item });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = contentPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Perubahan konten tidak valid.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const data = { ...parsed.data };
    if (data.instagram_url) {
      const ig = parseInstagramUrl(data.instagram_url);
      if (!ig.valid || !ig.canonicalUrl) {
        return NextResponse.json(
          { error: "URL Instagram tidak valid." },
          { status: 400 }
        );
      }
      data.instagram_url = ig.canonicalUrl;
    }

    const updated = await updateContent(id, data);
    if (!updated) {
      return NextResponse.json({ error: "Konten tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({ item: updated });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal memperbarui konten.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const removed = await deleteContent(id);
  if (!removed) {
    return NextResponse.json({ error: "Konten tidak ditemukan." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
