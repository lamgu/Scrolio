"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Calendar, Mail, RefreshCw } from "lucide-react";
import { AuthCard } from "@/components/shared/AuthCard";
import { AuthAlert } from "@/components/shared/auth/AuthAlert";
import { AuthButton } from "@/components/shared/auth/AuthButton";
import { AuthField } from "@/components/shared/auth/AuthField";
import { AuthPasswordField } from "@/components/shared/auth/AuthPasswordField";
import { OtpCodeInput } from "@/components/shared/auth/OtpCodeInput";
import { SocialAuthButtons } from "@/components/shared/auth/SocialAuthButtons";
import {
  ChallengeMascot,
  type ChallengeMascotState,
} from "@/components/challenge/ChallengeMascot";
import { useLanguage } from "@/components/shared/LanguageProvider";
import { soundManager } from "@/lib/sound";
import { getSafeRedirectPath } from "@/lib/redirect";
import type { UserGender } from "@/lib/types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_BIRTH_YEAR = 1940;
const MAX_BIRTH_YEAR = new Date().getFullYear() - 6;

interface RegisterFormProps {
  googleEnabled: boolean;
}

interface RegisterFieldErrors {
  email?: string;
  gender?: string;
  birthYear?: string;
  password?: string;
  confirmPassword?: string;
}

type RegisterStep = "details" | "verify";

const GENDER_OPTIONS: { value: UserGender; labelId: string; labelEn: string }[] =
  [
    { value: "male", labelId: "Laki-laki", labelEn: "Male" },
    { value: "female", labelId: "Perempuan", labelEn: "Female" },
    { value: "other", labelId: "Lainnya", labelEn: "Other" },
  ];

export function RegisterForm({ googleEnabled }: RegisterFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang, tr } = useLanguage();
  const nextPath = getSafeRedirectPath(searchParams.get("next"), "/");

  const [step, setStep] = useState<RegisterStep>("details");

  // Step 1 fields
  const [email, setEmail] = useState("");
  const [gender, setGender] = useState<UserGender | "">("");
  const [birthYear, setBirthYear] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});

  // Step 2 OTP verification states
  const [otpCode, setOtpCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [tiloState, setTiloState] = useState<ChallengeMascotState>("idle");

  // General form states
  const [formError, setFormError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [verifiedRedirect, setVerifiedRedirect] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Live 60-second countdown for Resend Code button
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const handleTiloSuccessComplete = useCallback(() => {
    if (verifiedRedirect) {
      router.push(verifiedRedirect);
      router.refresh();
    }
  }, [router, verifiedRedirect]);

  function validateStep1(): RegisterFieldErrors {
    const errors: RegisterFieldErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = tr("Email wajib diisi.", "Email is required.");
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = tr(
        "Masukkan format email yang valid.",
        "Enter a valid email address."
      );
    }

    if (!gender) {
      errors.gender = tr(
        "Pilih jenis kelamin terlebih dahulu.",
        "Please select your gender."
      );
    }

    const parsedYear = Number(birthYear.trim());
    if (!birthYear.trim()) {
      errors.birthYear = tr(
        "Tahun kelahiran wajib diisi.",
        "Birth year is required."
      );
    } else if (
      !/^\d{4}$/.test(birthYear.trim()) ||
      parsedYear < MIN_BIRTH_YEAR ||
      parsedYear > MAX_BIRTH_YEAR
    ) {
      errors.birthYear = tr(
        `Masukkan tahun antara ${MIN_BIRTH_YEAR} – ${MAX_BIRTH_YEAR}.`,
        `Enter a year between ${MIN_BIRTH_YEAR} – ${MAX_BIRTH_YEAR}.`
      );
    }

    if (!password) {
      errors.password = tr("Password wajib diisi.", "Password is required.");
    } else if (password.length < 8) {
      errors.password = tr(
        "Password minimal 8 karakter.",
        "Password must be at least 8 characters."
      );
    } else if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      errors.password = tr(
        "Password harus mengandung minimal 1 huruf dan 1 angka.",
        "Password must include at least 1 letter and 1 number."
      );
    }

    if (!confirmPassword) {
      errors.confirmPassword = tr(
        "Konfirmasi password wajib diisi.",
        "Please confirm your password."
      );
    } else if (password !== confirmPassword) {
      errors.confirmPassword = tr(
        "Konfirmasi password tidak cocok.",
        "Passwords do not match."
      );
    }

    return errors;
  }

  async function handleSendCodeSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    setFormError(null);
    setInfoNotice(null);
    const errors = validateStep1();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          gender,
          birth_year: Number(birthYear.trim()),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 429 && typeof data.retryAfterSeconds === "number") {
          setResendCooldown(data.retryAfterSeconds);
          setStep("verify");
          setInfoNotice(data.error);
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
      setTiloState("idle");
      setResendCooldown(
        typeof data.cooldownSeconds === "number" ? data.cooldownSeconds : 60
      );
      setDevPreviewCode(typeof data.devCode === "string" ? data.devCode : null);
      setStep("verify");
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

  async function handleVerifyCode(explicitCode?: string) {
    const codeToVerify = (explicitCode ?? otpCode).trim();
    if (verifying || verifiedRedirect) return;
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
    setVerifying(true);
    soundManager.unlockFromGesture();

    try {
      const res = await fetch("/api/auth/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          code: codeToVerify,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(
          data.error ||
            tr("Kode verifikasi tidak valid.", "Invalid verification code.")
        );
        return;
      }

      soundManager.play("stageComplete");
      setVerifiedRedirect(data.redirectTo || "/onboarding");
      setTiloState("success");
    } catch {
      setFormError(
        tr(
          "Tidak dapat terhubung ke server.",
          "Could not connect to the server."
        )
      );
    } finally {
      setVerifying(false);
    }
  }

  async function handleResendCode() {
    if (resending || resendCooldown > 0 || verifiedRedirect) return;
    setFormError(null);
    setInfoNotice(null);
    setResending(true);

    try {
      const res = await fetch("/api/auth/register/resend-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (typeof data.retryAfterSeconds === "number") {
          setResendCooldown(data.retryAfterSeconds);
        }
        setFormError(
          data.error ||
            tr("Gagal mengirim ulang kode.", "Failed to resend code.")
        );
        return;
      }

      setOtpCode("");
      setResendCooldown(
        typeof data.cooldownSeconds === "number" ? data.cooldownSeconds : 60
      );
      setDevPreviewCode(typeof data.devCode === "string" ? data.devCode : null);
      setInfoNotice(
        tr(
          "Kode verifikasi baru telah dikirim.",
          "A new verification code has been sent."
        )
      );
    } catch {
      setFormError(
        tr(
          "Tidak dapat terhubung ke server.",
          "Could not connect to the server."
        )
      );
    } finally {
      setResending(false);
    }
  }

  const loginHref =
    nextPath !== "/" ? `/login?next=${encodeURIComponent(nextPath)}` : "/login";

  // ============================================================================
  // STEP 2: EMAIL VERIFICATION (6 Separate Digit Boxes + 60s Resend + Large Tilo Idle)
  // ============================================================================
  if (step === "verify") {
    const busy = verifying || Boolean(verifiedRedirect);

    return (
      <AuthCard
        title={tr("Verifikasi Email", "Verify Email")}
        rightPanel={
          <div className="flex flex-col items-center justify-center">
            <ChallengeMascot
              mascot="tilo"
              animationState={tiloState}
              size="xl"
              className="!w-72 !h-72 xl:!w-80 xl:!h-80"
              onSuccessComplete={handleTiloSuccessComplete}
            />
          </div>
        }
        footer={
          <div className="flex items-center justify-center">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setFormError(null);
                setInfoNotice(null);
                setStep("details");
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
        {verifiedRedirect && (
          <AuthAlert
            variant="success"
            message={tr(
              "Email terverifikasi! Mengalihkan...",
              "Email verified! Redirecting..."
            )}
          />
        )}

        {/* Dev preview badge ONLY shown when no RESEND_API_KEY / BREVO_API_KEY is set on server */}
        {devPreviewCode && !verifiedRedirect && (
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
            loading={verifying}
            disabled={otpCode.length !== 6 || busy}
            loadingLabel={tr("Memverifikasi...", "Verifying...")}
            label={tr("Verifikasi", "Verify")}
          />
        </form>

        {/* Resend Code with 60-Second Cooldown */}
        <div className="flex items-center justify-center pt-1">
          <button
            type="button"
            disabled={resendCooldown > 0 || resending || busy}
            onClick={() => void handleResendCode()}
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
  // STEP 1: REGISTRATION DETAILS (Email, Gender, Birth Year, Password)
  // ============================================================================
  return (
    <AuthCard
      title={tr("Daftar", "Sign Up")}
      footer={
        <p className="text-xs text-center text-muted-ink">
          {tr("Sudah punya akun?", "Already have an account?")}{" "}
          <Link
            href={loginHref}
            className="font-bold text-primary-indigo hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/35 rounded"
          >
            {tr("Masuk", "Sign In")}
          </Link>
        </p>
      }
    >
      {formError && <AuthAlert variant="error" message={formError} />}

      <form
        onSubmit={handleSendCodeSubmit}
        noValidate
        className="flex flex-col gap-3.5"
      >
        <AuthField
          id="register-email"
          name="email"
          type="email"
          label="Email"
          autoComplete="email"
          placeholder="nama@email.com"
          icon={Mail}
          value={email}
          onChange={(val) => {
            setEmail(val);
            if (fieldErrors.email)
              setFieldErrors((prev) => ({ ...prev, email: undefined }));
          }}
          error={fieldErrors.email}
          disabled={submitting}
        />

        {/* Gender Selector */}
        <div className="flex flex-col gap-1.5">
          <span className="font-headline font-bold text-xs text-deep-charcoal">
            {tr("Jenis Kelamin", "Gender")}
          </span>
          <div
            role="radiogroup"
            aria-label={tr("Jenis Kelamin", "Gender")}
            className="grid grid-cols-3 gap-2"
          >
            {GENDER_OPTIONS.map((opt) => {
              const selected = gender === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={submitting}
                  onClick={() => {
                    setGender(opt.value);
                    if (fieldErrors.gender)
                      setFieldErrors((prev) => ({ ...prev, gender: undefined }));
                  }}
                  className={`py-2.5 px-2 rounded-[12px] border text-xs font-headline font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/35 disabled:opacity-50 ${
                    selected
                      ? "border-primary-indigo bg-primary-soft text-primary-indigo"
                      : fieldErrors.gender
                      ? "border-secondary-coral bg-pure-white text-deep-charcoal"
                      : "border-border-gray bg-pure-white text-deep-charcoal hover:border-primary-indigo/40 hover:bg-light-gray/40"
                  }`}
                >
                  {lang === "en" ? opt.labelEn : opt.labelId}
                </button>
              );
            })}
          </div>
          {fieldErrors.gender && (
            <p role="alert" className="text-xs font-medium text-secondary-coral-dark">
              {fieldErrors.gender}
            </p>
          )}
        </div>

        {/* Birth Year Input */}
        <AuthField
          id="register-birth-year"
          name="birth_year"
          type="text"
          label={tr("Tahun Kelahiran", "Birth Year")}
          placeholder="2004"
          icon={Calendar}
          value={birthYear}
          onChange={(val) => {
            const digitsOnly = val.replace(/\D/g, "").slice(0, 4);
            setBirthYear(digitsOnly);
            if (fieldErrors.birthYear)
              setFieldErrors((prev) => ({ ...prev, birthYear: undefined }));
          }}
          error={fieldErrors.birthYear}
          disabled={submitting}
        />

        <AuthPasswordField
          id="register-password"
          name="password"
          label="Password"
          autoComplete="new-password"
          placeholder={tr("Buat password", "Create a password")}
          value={password}
          onChange={(val) => {
            setPassword(val);
            if (fieldErrors.password) {
              setFieldErrors((prev) => ({ ...prev, password: undefined }));
            }
          }}
          error={fieldErrors.password}
          disabled={submitting}
        />

        <AuthPasswordField
          id="register-confirm-password"
          name="confirmPassword"
          label={tr("Konfirmasi Password", "Confirm Password")}
          autoComplete="new-password"
          placeholder={tr("Ulangi password", "Confirm your password")}
          value={confirmPassword}
          onChange={(val) => {
            setConfirmPassword(val);
            if (fieldErrors.confirmPassword) {
              setFieldErrors((prev) => ({
                ...prev,
                confirmPassword: undefined,
              }));
            }
          }}
          error={fieldErrors.confirmPassword}
          disabled={submitting}
        />

        <AuthButton
          loading={submitting}
          loadingLabel={tr("Mengirim kode...", "Sending code...")}
          label={tr("Daftar", "Sign Up")}
        />
      </form>

      <SocialAuthButtons
        mode="register"
        nextPath={nextPath}
        enabledProviders={{ google: googleEnabled }}
      />
    </AuthCard>
  );
}
