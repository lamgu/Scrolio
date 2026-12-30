import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getUserTutorialState, updateUserTutorialState } from "@/lib/db";
import { tutorialUpdateSchema } from "@/lib/types";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Autentikasi diperlukan." },
      { status: 401 }
    );
  }

  if (user.role !== "user") {
    return NextResponse.json(
      { error: "Tutorial hanya tersedia untuk pengguna biasa." },
      { status: 403 }
    );
  }

  return NextResponse.json({
    tutorial: await getUserTutorialState(user.id),
  });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Autentikasi diperlukan." },
      { status: 401 }
    );
  }

  if (user.role !== "user") {
    return NextResponse.json(
      { error: "Tutorial hanya tersedia untuk pengguna biasa." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const parsed = tutorialUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data tutorial tidak valid." },
      { status: 400 }
    );
  }

  const tutorial = await updateUserTutorialState(user.id, parsed.data);
  return NextResponse.json({ tutorial });
}
