"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail } from "lucide-react";
import { AuthCard } from "@/components/shared/AuthCard";
import { AuthAlert } from "@/components/shared/auth/AuthAlert";
import { AuthButton } from "@/components/shared/auth/AuthButton";
import { AuthField } from "@/components/shared/auth/AuthField";
import { AuthPasswordField } from "@/components/shared/auth/AuthPasswordField";
import { SocialAuthButtons } from "@/components/shared/auth/SocialAuthButtons";
import { registerWithPassword } from "@/lib/auth-client";
import { getSafeRedirectPath } from "@/lib/redirect";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface RegisterFormProps {
  googleEnabled: boolean;
}

interface RegisterFieldErrors {
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export function RegisterForm({ googleEnabled }: RegisterFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = getSafeRedirectPath(searchParams.get("next"), "/");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function validate(): RegisterFieldErrors {
    const errors: RegisterFieldErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = "Email wajib diisi.";
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = "Masukkan format email yang valid (contoh: nama@email.com).";
    }

    if (!password) {
      errors.password = "Password wajib diisi.";
    } else if (password.length < 8) {
      errors.password = "Password minimal 8 karakter.";
    } else if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      errors.password = "Password harus mengandung minimal 1 huruf dan 1 angka.";
    }

    if (!confirmPassword) {
      errors.confirmPassword = "Konfirmasi password wajib diisi.";
    } else if (password !== confirmPassword) {
      errors.confirmPassword = "Konfirmasi password tidak cocok dengan password.";
    }

    return errors;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || success) return;

    setFormError(null);
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const result = await registerWithPassword({
        email: email.trim(),
        password,
      });

      if (!result.ok) {
        setFormError(result.error);
        return;
      }

      setSuccess(
        result.message || "Akun berhasil dibuat! Mengalihkan ke Discover Feed..."
      );
      setTimeout(() => {
        router.push(nextPath);
        router.refresh();
      }, 600);
    } finally {
      setSubmitting(false);
    }
  }

  const loginHref =
    nextPath !== "/" ? `/login?next=${encodeURIComponent(nextPath)}` : "/login";
  const formDisabled = submitting || Boolean(success);

  return (
    <AuthCard
      subtitle="Buat akun Scrolio dan mulai berpikir kritis."
      footer={
        <div className="flex flex-col gap-2.5 text-xs text-center">
          <p className="text-muted-ink">
            Sudah punya akun?{" "}
            <Link
              href={loginHref}
              className="font-bold text-primary-indigo hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/35 rounded"
            >
              Masuk di sini
            </Link>
          </p>
          <Link
            href="/"
            className="font-semibold text-muted-ink hover:text-deep-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/35 rounded w-fit mx-auto"
          >
            Kembali ke Discover
          </Link>
        </div>
      }
    >
      {formError && <AuthAlert variant="error" message={formError} />}
      {success && <AuthAlert variant="success" message={success} />}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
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
            if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
          }}
          error={fieldErrors.email}
          disabled={formDisabled}
        />

        <AuthPasswordField
          id="register-password"
          name="password"
          label="Password"
          autoComplete="new-password"
          placeholder="Buat password baru"
          helperText="Minimal 8 karakter, kombinasi huruf dan angka."
          value={password}
          onChange={(val) => {
            setPassword(val);
            if (fieldErrors.password) {
              setFieldErrors((prev) => ({ ...prev, password: undefined }));
            }
          }}
          error={fieldErrors.password}
          disabled={formDisabled}
        />

        <AuthPasswordField
          id="register-confirm-password"
          name="confirmPassword"
          label="Konfirmasi Password"
          autoComplete="new-password"
          placeholder="Ulangi password kamu"
          value={confirmPassword}
          onChange={(val) => {
            setConfirmPassword(val);
            if (fieldErrors.confirmPassword) {
              setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
            }
          }}
          error={fieldErrors.confirmPassword}
          disabled={formDisabled}
        />

        <AuthButton
          loading={submitting}
          disabled={Boolean(success)}
          loadingLabel="Mendaftarkan..."
          label="Daftar Akun"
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
