import { NextResponse } from "next/server";
import { listCategories } from "@/lib/db";

export async function GET() {
  const categories = await listCategories();
  return NextResponse.json({ items: categories });
}
