import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import { registerWithEmail } from "@/lib/email-auth-provider";
import { registerInputSchema } from "@/lib/types";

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

    const parsed = registerInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input registrasi tidak valid." },
        { status: 400 }
      );
    }

    const result = registerWithEmail({
      email: parsed.data.email,
      password: parsed.data.password,
      display_name: parsed.data.display_name,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    await setSessionCookie(result.user);

    return NextResponse.json(
      {
        message: result.message,
        user: result.user,
        redirectTo: result.user.onboarding_completed ? "/" : "/onboarding",
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message.includes("UNIQUE constraint failed")) {
      return NextResponse.json(
        { error: "Email atau username sudah terdaftar." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses registrasi." },
      { status: 500 }
    );
  }
}
