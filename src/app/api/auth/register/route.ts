import { NextResponse } from "next/server";

/**
 * Direct unverified registration is disabled to prevent bypassing Email OTP verification.
 * Clients must complete the verified flow:
 *   1) POST /api/auth/register/send-code
 *   2) POST /api/auth/register/verify
 */
export async function POST() {
  return NextResponse.json(
    {
      error:
        "Verifikasi email wajib dilakukan sebelum membuat akun. Gunakan halaman pendaftaran.",
    },
    { status: 403 }
  );
}
