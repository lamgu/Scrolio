"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail, ShieldCheck } from "lucide-react";
import { AuthCard } from "@/components/shared/AuthCard";
import { AuthAlert } from "@/components/shared/auth/AuthAlert";
import { AuthButton } from "@/components/shared/auth/AuthButton";
import { AuthField } from "@/components/shared/auth/AuthField";
import { AuthPasswordField } from "@/components/shared/auth/AuthPasswordField";
import { SocialAuthButtons } from "@/components/shared/auth/SocialAuthButtons";
import { loginWithPassword } from "@/lib/auth-client";
import { getSafeRedirectPath } from "@/lib/redirect";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  oauth_cancelled: "Login Google dibatalkan. Silakan coba lagi jika ingin melanjutkan.",
  oauth_state: "Sesi otorisasi tidak valid atau sudah kedaluwarsa. Silakan coba lagi.",
  oauth_unverified: "Email akun Google Anda belum terverifikasi.",
  oauth_unconfigured: "Integrasi Google Login belum dikonfigurasi di server.",
  oauth_failed: "Gagal masuk dengan Google. Silakan coba lagi.",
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
  const nextPath = getSafeRedirectPath(searchParams.get("next"), "/");
  const oauthErrorKey = searchParams.get("error") || "";
  const initialOAuthError = OAUTH_ERROR_MESSAGES[oauthErrorKey] || null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(initialOAuthError);
  const [submitting, setSubmitting] = useState(false);

  function validate(): LoginFieldErrors {
    const errors: LoginFieldErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = "Email wajib diisi.";
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = "Masukkan format email yang valid (contoh: nama@email.com).";
    }

    if (!password) {
      errors.password = "Password wajib diisi.";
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

  function fillDemoCredentials() {
    setEmail("maya@scrolio.app");
    setPassword("scrolio123");
    setFieldErrors({});
    setFormError(null);
  }

  const registerHref =
    nextPath !== "/" ? `/register?next=${encodeURIComponent(nextPath)}` : "/register";

  return (
    <AuthCard
      subtitle="Masuk untuk melanjutkan latihan berpikir kritis."
      footer={
        <div className="flex flex-col gap-3 text-xs">
          <p className="text-center text-muted-ink">
            Belum punya akun?{" "}
            <Link
              href={registerHref}
              className="font-bold text-primary-indigo hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/35 rounded"
            >
              Daftar sekarang
            </Link>
          </p>
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border-gray/70">
            <Link
              href="/"
              className="font-semibold text-muted-ink hover:text-deep-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/35 rounded"
            >
              Kembali ke Discover
            </Link>
            <Link
              href="/admin/login"
              className="inline-flex items-center gap-1 font-semibold text-primary-indigo hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/35 rounded"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Login Admin</span>
            </Link>
          </div>
        </div>
      }
    >
      {formError && <AuthAlert variant="error" message={formError} />}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <AuthField
          id="login-email"
          name="email"
          type="email"
          label="Email"
          autoComplete="email"
          placeholder="nama@scrolio.app"
          icon={Mail}
          value={email}
          onChange={(val) => {
            setEmail(val);
            if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
          }}
          error={fieldErrors.email}
          disabled={submitting}
        />

        <AuthPasswordField
          id="login-password"
          name="password"
          label="Password"
          autoComplete="current-password"
          placeholder="Masukkan password kamu"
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

        <AuthButton
          loading={submitting}
          loadingLabel="Memproses..."
          label="Masuk ke Scrolio"
        />
      </form>

      <SocialAuthButtons
        mode="login"
        nextPath={nextPath}
        enabledProviders={{ google: googleEnabled }}
      />

      <div className="rounded-[14px] bg-warm-cream border border-border-gray p-3.5 text-xs text-muted-ink flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-headline font-bold text-deep-charcoal">
            Akun Prototype (Dev Seed)
          </span>
          <button
            type="button"
            onClick={fillDemoCredentials}
            className="text-[11px] font-bold text-primary-indigo hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/35 rounded"
          >
            Isi otomatis
          </button>
        </div>
        <p className="break-words">
          Learner: <code className="font-mono text-deep-charcoal">maya@scrolio.app</code> /{" "}
          <code className="font-mono text-deep-charcoal">scrolio123</code>
        </p>
      </div>
    </AuthCard>
  );
}
