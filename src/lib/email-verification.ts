import crypto from "node:crypto";

export const OTP_LENGTH = 6;
export const OTP_EXPIRY_MINUTES = 10;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
export const OTP_MAX_ATTEMPTS = 5;

// Lightweight in-memory sliding-window rate limiter to protect Brevo quota & prevent brute-force
const rateLimitBuckets = new Map<string, number[]>();

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "local";
}

export function checkSlidingRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: true } | { allowed: false; retryAfterSeconds: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const timestamps = (rateLimitBuckets.get(key) || []).filter(
    (ts) => ts > cutoff
  );

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000)
    );
    rateLimitBuckets.set(key, timestamps);
    return { allowed: false, retryAfterSeconds };
  }

  timestamps.push(now);
  rateLimitBuckets.set(key, timestamps);
  return { allowed: true };
}

export type OtpPurpose = "register" | "reset";

export function generateVerificationCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function generateResetToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function hashVerificationCode(
  email: string,
  code: string,
  purpose: OtpPurpose = "register"
): string {
  const secret =
    process.env.SESSION_SECRET || "scrolio-dev-secret-change-in-production-32chars";
  const prefix = purpose === "reset" ? "reset:" : "";
  return crypto
    .createHmac("sha256", secret)
    .update(`${prefix}${email.trim().toLowerCase()}:${code.trim()}`)
    .digest("hex");
}

export function verifyVerificationCodeHash(
  email: string,
  code: string,
  storedHash: string,
  purpose: OtpPurpose = "register"
): boolean {
  const computed = hashVerificationCode(email, code, purpose);
  const a = Buffer.from(computed, "hex");
  const b = Buffer.from(storedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function hashResetToken(email: string, token: string): string {
  const secret =
    process.env.SESSION_SECRET || "scrolio-dev-secret-change-in-production-32chars";
  return crypto
    .createHmac("sha256", secret)
    .update(`reset-token:${email.trim().toLowerCase()}:${token.trim()}`)
    .digest("hex");
}

export function verifyResetTokenHash(
  email: string,
  token: string,
  storedHash: string
): boolean {
  const computed = hashResetToken(email, token);
  const a = Buffer.from(computed, "hex");
  const b = Buffer.from(storedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function computeResendRemainingSeconds(lastSentAtIso: string): number {
  const lastMs = Date.parse(lastSentAtIso);
  if (!Number.isFinite(lastMs)) return 0;
  const elapsedSec = Math.floor((Date.now() - lastMs) / 1000);
  return Math.max(0, OTP_RESEND_COOLDOWN_SECONDS - elapsedSec);
}

export interface EmailSendResult {
  deliveredVia: "resend" | "brevo" | "dev_fallback";
  devCode?: string;
}

function buildVerificationEmailHtml(
  code: string,
  purpose: OtpPurpose = "register"
): string {
  const digits = code
    .split("")
    .map(
      (d) =>
        `<span style="display:inline-block;width:40px;height:48px;line-height:48px;text-align:center;font-size:22px;font-weight:800;color:#29283D;background:#F4F3FD;border:1.5px solid #6258D9;border-radius:12px;margin:0 3px;font-family:monospace;">${d}</span>`
    )
    .join("");

  const heading =
    purpose === "reset" ? "Kode Reset Password" : "Kode Verifikasi Email";
  const bodyCopy =
    purpose === "reset"
      ? `Masukkan 6 digit kode berikut untuk mereset password akun Scrolio kamu. Kode berlaku selama ${OTP_EXPIRY_MINUTES} menit.`
      : `Masukkan 6 digit kode berikut untuk menyelesaikan pendaftaran akun Scrolio kamu. Kode berlaku selama ${OTP_EXPIRY_MINUTES} menit.`;
  const footerCopy =
    purpose === "reset"
      ? "Jika kamu tidak meminta reset password, abaikan email ini. Password akunmu tetap aman."
      : "Jika kamu tidak merasa mendaftar di Scrolio, abaikan email ini.";

  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;background:#FFFFFF;border:1px solid #EAEAF0;border-radius:20px;">
      <p style="font-size:20px;font-weight:800;color:#6258D9;margin:0 0 8px;">scrolio.</p>
      <h1 style="font-size:20px;font-weight:800;color:#29283D;margin:0 0 12px;">${heading}</h1>
      <p style="font-size:14px;color:#5D5B72;line-height:1.6;margin:0 0 24px;">
        ${bodyCopy}
      </p>
      <div style="text-align:center;margin:24px 0;">${digits}</div>
      <p style="font-size:12px;color:#8D8BA1;margin:24px 0 0;">
        ${footerCopy}
      </p>
    </div>
  `.trim();
}

export async function sendVerificationEmail(input: {
  to: string;
  code: string;
  purpose?: OtpPurpose;
}): Promise<EmailSendResult> {
  const purpose: OtpPurpose = input.purpose ?? "register";
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const brevoKey = process.env.BREVO_API_KEY?.trim();
  const fromAddress =
    process.env.EMAIL_FROM?.trim() || "Scrolio <onboarding@resend.dev>";

  const subject =
    purpose === "reset"
      ? `${input.code} adalah kode reset password Scrolio kamu`
      : `${input.code} adalah kode verifikasi Scrolio kamu`;
  const html = buildVerificationEmailHtml(input.code, purpose);

  if (resendKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [input.to],
        subject,
        html,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.error("[Scrolio Email] Resend API failed:", res.status, errBody);
      throw new Error("Gagal mengirim email verifikasi. Coba lagi beberapa saat.");
    }

    return { deliveredVia: "resend" };
  }

  if (brevoKey) {
    const senderEmail =
      process.env.EMAIL_FROM_ADDRESS?.trim() || "no-reply@scrolio.app";
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": brevoKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sender: { name: "Scrolio", email: senderEmail },
        to: [{ email: input.to }],
        subject,
        htmlContent: html,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.error("[Scrolio Email] Brevo API failed:", res.status, errBody);
      throw new Error("Gagal mengirim email verifikasi. Coba lagi beberapa saat.");
    }

    return { deliveredVia: "brevo" };
  }

  // Never leak dev fallback codes in production
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Layanan pengiriman email belum dikonfigurasi di server produksi."
    );
  }

  // Local / Unconfigured Email Provider Dev Fallback
  console.info(
    `\n==================================================\n[SCROLIO EMAIL VERIFICATION OTP]\nTo   : ${input.to}\nCode : ${input.code} (berlaku ${OTP_EXPIRY_MINUTES} menit)\n==================================================\n`
  );

  return {
    deliveredVia: "dev_fallback",
    devCode: input.code,
  };
}
