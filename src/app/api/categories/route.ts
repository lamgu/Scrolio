import { NextResponse } from "next/server";
import { listCategories } from "@/lib/db";

export async function GET() {
  const categories = listCategories();
  return NextResponse.json({ items: categories });
}
