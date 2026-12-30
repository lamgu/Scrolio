import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import { authenticateWithEmail } from "@/lib/email-auth-provider";
import { canAccessAdmin } from "@/lib/rbac";
import { loginInputSchema } from "@/lib/types";

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Format permintaan tidak valid." },
        { status: 400 }
      );
    }

    const parsed = loginInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid." },
        { status: 400 }
      );
    }

    const rawBody = body as Record<string, unknown>;
    const requireAdmin = Boolean(rawBody?.requireAdmin);
    const result = await authenticateWithEmail({
      email: parsed.data.email,
      password: parsed.data.password,
      requireAdmin,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    await setSessionCookie(result.user);

    return NextResponse.json({
      user: result.user,
      redirectTo: canAccessAdmin(result.user.role) && requireAdmin ? "/admin" : "/",
    });
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses login." },
      { status: 500 }
    );
  }
}
