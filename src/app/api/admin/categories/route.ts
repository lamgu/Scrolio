import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { createCategory, listCategories } from "@/lib/db";
import { categoryInputSchema } from "@/lib/types";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  return NextResponse.json({ items: await listCategories() });
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = categoryInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input kategori tidak valid." },
        { status: 400 }
      );
    }

    const category = await createCategory(parsed.data);
    return NextResponse.json({ item: category }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Kategori dengan nama tersebut mungkin sudah ada." },
      { status: 409 }
    );
  }
}
