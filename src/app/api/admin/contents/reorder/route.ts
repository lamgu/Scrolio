import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { listContents, reorderContents } from "@/lib/db";
import { reorderContentsSchema } from "@/lib/types";

export async function PATCH(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = reorderContentsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Daftar urutan konten tidak valid." },
        { status: 400 }
      );
    }

    await reorderContents(parsed.data.orderedIds);
    const updated = await listContents({ status: "all", limit: 100, offset: 0 });
    return NextResponse.json({ items: updated.items });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal memperbarui urutan konten.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
