"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail } from "lucide-react";
import { AuthCard } from "@/components/shared/auth/AuthCard";
import { AuthAlert } from "@/components/shared/auth/AuthAlert";
import { AuthButton } from "@/components/shared/auth/AuthButton";
import { AuthField } from "@/components/shared/auth/AuthField";
import { AuthPasswordField } from "@/components/shared/auth/AuthPasswordField";
import { SocialAuthButtons } from "@/components/shared/auth/SocialAuthButtons";
import { useLanguage } from "@/components/shared/LanguageProvider";
import { loginWithPassword } from "@/lib/auth-client";
import { getSafeRedirectPath } from "@/lib/redirect";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const OAUTH_ERROR_MESSAGES: Record<string, { id: string; en: string }> = {
  oauth_cancelled: {
    id: "Login Google dibatalkan. Silakan coba lagi.",
    en: "Google sign-in was cancelled. Please try again.",
  },
  oauth_state: {
    id: "Sesi otorisasi tidak valid atau kedaluwarsa. Silakan coba lagi.",
    en: "Authorization session expired. Please try again.",
  },
  oauth_unverified: {
    id: "Email akun Google Anda belum terverifikasi.",
    en: "Your Google account email is not verified.",
  },
  oauth_unconfigured: {
    id: "Integrasi Google Login belum dikonfigurasi di server.",
    en: "Google Sign-In is not configured on the server.",
  },
  oauth_failed: {
    id: "Gagal masuk dengan Google. Silakan coba lagi.",
    en: "Failed to sign in with Google. Please try again.",
  },
};

interface LoginFormProps {
  googleEnabled: boolean;
}

interface LoginFieldErrors {
  email?: string;
  password?: string;
}

export function LoginForm({ googleEnabled }: LoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang, tr } = useLanguage();

  const nextPath = getSafeRedirectPath(searchParams.get("next"), "/");
  const oauthErrorKey = searchParams.get("error") || "";
  const resetSuccess = searchParams.get("reset") === "success";
  const initialOAuthError = OAUTH_ERROR_MESSAGES[oauthErrorKey]
    ? OAUTH_ERROR_MESSAGES[oauthErrorKey][lang]
    : null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(initialOAuthError);
  const [submitting, setSubmitting] = useState(false);

  function validate(): LoginFieldErrors {
    const errors: LoginFieldErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = tr("Email wajib diisi.", "Email is required.");
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = tr(
        "Masukkan format email yang valid.",
        "Enter a valid email address."
      );
    }

    if (!password) {
      errors.password = tr("Password wajib diisi.", "Password is required.");
    }

    return errors;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    setFormError(null);
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const result = await loginWithPassword({
        email: email.trim(),
        password,
        requireAdmin: false,
      });

      if (!result.ok) {
        setFormError(result.error);
        return;
      }

      const target = result.user.onboarding_completed ? nextPath : "/onboarding";
      router.push(target);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  const registerHref =
    nextPath !== "/"
      ? `/register?next=${encodeURIComponent(nextPath)}`
      : "/register";

  return (
    <AuthCard
      title={tr("Masuk", "Sign In")}
      footer={
        <p className="text-xs text-center text-muted-ink">
          {tr("Belum punya akun?", "Don't have an account?")}{" "}
          <Link
            href={registerHref}
            className="font-bold text-primary-indigo hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/35 rounded"
          >
            {tr("Daftar", "Sign Up")}
          </Link>
        </p>
      }
    >
      {resetSuccess && !formError && (
        <AuthAlert
          variant="success"
          message={tr(
            "Password berhasil diperbarui. Silakan masuk.",
            "Password updated successfully. Please sign in."
          )}
        />
      )}
      {formError && <AuthAlert variant="error" message={formError} />}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <AuthField
          id="login-email"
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

        <div className="flex flex-col gap-1.5">
          <AuthPasswordField
            id="login-password"
            name="password"
            label="Password"
            autoComplete="current-password"
            placeholder={tr("Masukkan password", "Enter your password")}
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
          <div className="flex justify-end">
            <Link
              href="/forgot-password"
              className="text-xs font-bold text-primary-indigo hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/35 rounded"
            >
              {tr("Lupa password?", "Forgot password?")}
            </Link>
          </div>
        </div>

        <AuthButton
          loading={submitting}
          loadingLabel={tr("Memproses...", "Signing in...")}
          label={tr("Masuk", "Sign In")}
        />
      </form>

      <SocialAuthButtons
        mode="login"
        nextPath={nextPath}
        enabledProviders={{ google: googleEnabled }}
      />
    </AuthCard>
  );
}
