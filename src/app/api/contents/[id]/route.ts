import { NextResponse } from "next/server";
import { getContentById } from "@/lib/db";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const content = await getContentById(id, true);
  if (!content) {
    return NextResponse.json(
      { error: "Konten tidak ditemukan atau belum dipublikasikan." },
      { status: 404 }
    );
  }
  return NextResponse.json({ item: content });
}
