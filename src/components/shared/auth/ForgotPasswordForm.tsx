"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Mail, RefreshCw } from "lucide-react";
import { AuthCard } from "@/components/shared/auth/AuthCard";
import { AuthAlert } from "@/components/shared/auth/AuthAlert";
import { AuthButton } from "@/components/shared/auth/AuthButton";
import { AuthField } from "@/components/shared/auth/AuthField";
import { AuthPasswordField } from "@/components/shared/auth/AuthPasswordField";
import { OtpCodeInput } from "@/components/shared/auth/OtpCodeInput";
import {
  ChallengeMascot,
  type ChallengeMascotState,
} from "@/components/challenge/ChallengeMascot";
import { useLanguage } from "@/components/shared/LanguageProvider";
import { soundManager } from "@/lib/sound";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type ForgotStep = "email" | "verify" | "reset";

export function ForgotPasswordForm() {
  const router = useRouter();
  const { tr } = useLanguage();

  const [step, setStep] = useState<ForgotStep>("email");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();

  // Step 2: OTP verification
  const [otpCode, setOtpCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);

  // Step 3: Reset password
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [confirmError, setConfirmError] = useState<string | undefined>();

  // Shared UI states
  const [formError, setFormError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [mascotState, setMascotState] = useState<ChallengeMascotState>("idle");
  const pendingActionRef = useRef<
    { type: "to_reset" } | { type: "to_login" } | null
  >(null);

  // Live 60-second resend countdown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const handleMascotSuccessComplete = useCallback(() => {
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    if (!action) {
      setMascotState("idle");
      return;
    }

    if (action.type === "to_reset") {
      setMascotState("idle");
      setFormError(null);
      setInfoNotice(null);
      setStep("reset");
    } else if (action.type === "to_login") {
      router.push("/login?reset=success");
      router.refresh();
    }
  }, [router]);

  async function requestResetCode(options?: { isResend?: boolean }) {
    const isResend = Boolean(options?.isResend);
    const trimmed = email.trim().toLowerCase();

    if (!trimmed) {
      setEmailError(tr("Email wajib diisi.", "Email is required."));
      return;
    }
    if (!EMAIL_PATTERN.test(trimmed)) {
      setEmailError(
        tr("Masukkan format email yang valid.", "Enter a valid email address.")
      );
      return;
    }

    setEmailError(undefined);
    setFormError(null);
    setInfoNotice(null);
    if (isResend) {
      setResending(true);
    } else {
      setSubmitting(true);
    }

    try {
      const res = await fetch("/api/auth/forgot-password/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 429 && typeof data.retryAfterSeconds === "number") {
          setResendCooldown(data.retryAfterSeconds);
          if (!isResend) {
            setStep("verify");
          }
          setFormError(data.error);
          return;
        }
        setFormError(
          data.error ||
            tr(
              "Gagal mengirim kode verifikasi.",
              "Failed to send verification code."
            )
        );
        return;
      }

      setOtpCode("");
      setMascotState("idle");
      setResendCooldown(
        typeof data.cooldownSeconds === "number" ? data.cooldownSeconds : 60
      );
      setDevPreviewCode(typeof data.devCode === "string" ? data.devCode : null);

      if (isResend) {
        setInfoNotice(
          tr(
            "Kode verifikasi baru telah dikirim.",
            "A new verification code has been sent."
          )
        );
      } else {
        setStep("verify");
      }
    } catch {
      setFormError(
        tr(
          "Tidak dapat terhubung ke server.",
          "Could not connect to the server."
        )
      );
    } finally {
      if (isResend) {
        setResending(false);
      } else {
        setSubmitting(false);
      }
    }
  }

  async function handleVerifyCode(explicitCode?: string) {
    const codeToVerify = (explicitCode ?? otpCode).trim();
    if (submitting || mascotState === "success") return;

    if (!/^\d{6}$/.test(codeToVerify)) {
      setFormError(
        tr(
          "Masukkan 6 digit kode verifikasi.",
          "Enter the 6-digit verification code."
        )
      );
      return;
    }

    setFormError(null);
    setInfoNotice(null);
    setSubmitting(true);
    soundManager.unlockFromGesture();

    try {
      const res = await fetch("/api/auth/forgot-password/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          code: codeToVerify,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.resetToken) {
        setFormError(
          data.error ||
            tr("Kode verifikasi tidak valid.", "Invalid verification code.")
        );
        return;
      }

      soundManager.play("stageComplete");
      setResetToken(String(data.resetToken));
      pendingActionRef.current = { type: "to_reset" };
      setMascotState("success");
    } catch {
      setFormError(
        tr(
          "Tidak dapat terhubung ke server.",
          "Could not connect to the server."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || mascotState === "success") return;

    setPasswordError(undefined);
    setConfirmError(undefined);
    setFormError(null);

    let hasErr = false;
    if (!password) {
      setPasswordError(
        tr("Password baru wajib diisi.", "New password is required.")
      );
      hasErr = true;
    } else if (password.length < 8) {
      setPasswordError(
        tr(
          "Password minimal 8 karakter.",
          "Password must be at least 8 characters."
        )
      );
      hasErr = true;
    } else if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      setPasswordError(
        tr(
          "Password harus mengandung minimal 1 huruf dan 1 angka.",
          "Password must include at least 1 letter and 1 number."
        )
      );
      hasErr = true;
    }

    if (!confirmPassword) {
      setConfirmError(
        tr(
          "Konfirmasi password wajib diisi.",
          "Please confirm your new password."
        )
      );
      hasErr = true;
    } else if (password !== confirmPassword) {
      setConfirmError(
        tr("Konfirmasi password tidak cocok.", "Passwords do not match.")
      );
      hasErr = true;
    }

    if (hasErr || !resetToken) return;

    setSubmitting(true);
    soundManager.unlockFromGesture();

    try {
      const res = await fetch("/api/auth/forgot-password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          resetToken,
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(
          data.error ||
            tr("Gagal memperbarui password.", "Failed to reset password.")
        );
        return;
      }

      soundManager.play("stageComplete");
      setInfoNotice(
        tr(
          "Password berhasil diperbarui!",
          "Password updated successfully!"
        )
      );
      pendingActionRef.current = { type: "to_login" };
      setMascotState("success");
    } catch {
      setFormError(
        tr(
          "Tidak dapat terhubung ke server.",
          "Could not connect to the server."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  const tiloRightPanel = (
    <div className="flex flex-col items-center justify-center">
      <ChallengeMascot
        key={`forgot-mascot-${step}`}
        mascot={step === "reset" ? "jupi" : "tilo"}
        animationState={mascotState}
        size="xl"
        className="!w-72 !h-72 xl:!w-80 xl:!h-80"
        onSuccessComplete={handleMascotSuccessComplete}
      />
    </div>
  );

  // ============================================================================
  // STEP 2: EMAIL OTP VERIFICATION (6 Separate Boxes + 60s Resend + Large Tilo)
  // ============================================================================
  if (step === "verify") {
    const busy = submitting || mascotState === "success";

    return (
      <AuthCard
        title={tr("Verifikasi Email", "Verify Email")}
        rightPanel={tiloRightPanel}
        footer={
          <div className="flex items-center justify-center">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setFormError(null);
                setInfoNotice(null);
                setStep("email");
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-ink hover:text-deep-charcoal transition-colors disabled:opacity-50"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{tr("Ubah email", "Change email")}</span>
            </button>
          </div>
        }
      >
        <p className="text-xs text-muted-ink -mt-2">
          {tr("Kode dikirim ke", "Code sent to")}{" "}
          <span className="font-bold text-deep-charcoal">{email.trim()}</span>
        </p>

        {formError && <AuthAlert variant="error" message={formError} />}
        {infoNotice && <AuthAlert variant="success" message={infoNotice} />}

        {devPreviewCode && mascotState !== "success" && (
          <div className="rounded-[12px] border border-soft-yellow bg-warm-cream px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
            <span className="text-muted-ink font-medium">
              {tr("Kode (Dev Mode):", "Code (Dev Mode):")}
            </span>
            <span className="font-mono font-extrabold tracking-[0.2em] text-deep-charcoal select-all">
              {devPreviewCode}
            </span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleVerifyCode();
          }}
          className="flex flex-col gap-5"
        >
          <OtpCodeInput
            length={6}
            value={otpCode}
            disabled={busy}
            hasError={Boolean(formError)}
            onChange={(val) => {
              setOtpCode(val);
              if (formError) setFormError(null);
            }}
            onComplete={(fullCode) => {
              void handleVerifyCode(fullCode);
            }}
          />

          <AuthButton
            loading={submitting}
            disabled={otpCode.length !== 6 || busy}
            loadingLabel={tr("Memverifikasi...", "Verifying...")}
            label={tr("Verifikasi", "Verify")}
          />
        </form>

        <div className="flex items-center justify-center pt-1">
          <button
            type="button"
            disabled={resendCooldown > 0 || resending || busy}
            onClick={() => void requestResetCode({ isResend: true })}
            className="inline-flex items-center gap-1.5 text-xs font-headline font-bold text-primary-indigo hover:underline disabled:text-muted-ink disabled:no-underline disabled:cursor-not-allowed transition-colors"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${resending ? "animate-spin" : ""}`}
            />
            <span>
              {resending
                ? tr("Mengirim ulang...", "Resending...")
                : resendCooldown > 0
                ? tr(
                    `Kirim ulang kode (${resendCooldown}d)`,
                    `Resend code (${resendCooldown}s)`
                  )
                : tr("Kirim ulang kode", "Resend code")}
            </span>
          </button>
        </div>
      </AuthCard>
    );
  }

  // ============================================================================
  // STEP 3: RESET PASSWORD (New Password + Confirm)
  // ============================================================================
  if (step === "reset") {
    const busy = submitting || mascotState === "success";

    return (
      <AuthCard
        title={tr("Reset Password", "Reset Password")}
        rightPanel={tiloRightPanel}
      >
        {formError && <AuthAlert variant="error" message={formError} />}
        {infoNotice && <AuthAlert variant="success" message={infoNotice} />}

        <form
          onSubmit={handleResetPassword}
          noValidate
          className="flex flex-col gap-4"
        >
          <AuthPasswordField
            id="reset-new-password"
            name="password"
            label={tr("Password Baru", "New Password")}
            autoComplete="new-password"
            placeholder={tr("Buat password baru", "Create a new password")}
            value={password}
            onChange={(val) => {
              setPassword(val);
              if (passwordError) setPasswordError(undefined);
            }}
            error={passwordError}
            disabled={busy}
          />

          <AuthPasswordField
            id="reset-confirm-password"
            name="confirmPassword"
            label={tr("Konfirmasi Password", "Confirm Password")}
            autoComplete="new-password"
            placeholder={tr("Ulangi password baru", "Confirm new password")}
            value={confirmPassword}
            onChange={(val) => {
              setConfirmPassword(val);
              if (confirmError) setConfirmError(undefined);
            }}
            error={confirmError}
            disabled={busy}
          />

          <AuthButton
            loading={submitting}
            disabled={busy}
            loadingLabel={tr("Menyimpan...", "Saving...")}
            label={tr("Simpan Password", "Save Password")}
          />
        </form>
      </AuthCard>
    );
  }

  // ============================================================================
  // STEP 1: ENTER EMAIL
  // ============================================================================
  return (
    <AuthCard
      title={tr("Lupa Password", "Forgot Password")}
      rightPanel={tiloRightPanel}
      footer={
        <div className="flex items-center justify-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-ink hover:text-deep-charcoal transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{tr("Kembali ke Masuk", "Back to Sign In")}</span>
          </Link>
        </div>
      }
    >
      {formError && <AuthAlert variant="error" message={formError} />}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void requestResetCode({ isResend: false });
        }}
        noValidate
        className="flex flex-col gap-4"
      >
        <AuthField
          id="forgot-email"
          name="email"
          type="email"
          label="Email"
          autoComplete="email"
          placeholder="nama@email.com"
          icon={Mail}
          value={email}
          onChange={(val) => {
            setEmail(val);
            if (emailError) setEmailError(undefined);
            if (formError) setFormError(null);
          }}
          error={emailError}
          disabled={submitting}
        />

        <AuthButton
          loading={submitting}
          loadingLabel={tr("Mengirim kode...", "Sending code...")}
          label={tr("Kirim Kode", "Send Code")}
        />
      </form>
    </AuthCard>
  );
}
