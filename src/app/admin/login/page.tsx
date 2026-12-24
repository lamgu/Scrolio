"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Mail, ShieldCheck } from "lucide-react";
import { AuthAlert } from "@/components/shared/auth/AuthAlert";
import { AuthButton } from "@/components/shared/auth/AuthButton";
import { AuthField } from "@/components/shared/auth/AuthField";
import { AuthPasswordField } from "@/components/shared/auth/AuthPasswordField";
import { loginWithPassword } from "@/lib/auth-client";
import { getSafeRedirectPath } from "@/lib/redirect";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface AdminFieldErrors {
  email?: string;
  password?: string;
}

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isForbidden = searchParams.get("error") === "forbidden";
  const rawNext = getSafeRedirectPath(searchParams.get("next"), "/admin");
  const nextPath = rawNext.startsWith("/admin") ? rawNext : "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<AdminFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(
    isForbidden
      ? "Akses ditolak. Akun pengguna biasa tidak diizinkan membuka Admin Dashboard."
      : null
  );
  const [submitting, setSubmitting] = useState(false);

  function validate(): AdminFieldErrors {
    const errors: AdminFieldErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = "Email admin wajib diisi.";
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = "Masukkan format email yang valid.";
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
        requireAdmin: true,
      });

      if (!result.ok) {
        setFormError(result.error);
        return;
      }

      router.push(nextPath);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  function fillAdminDemoCredentials() {
    setEmail("admin@scrolio.app");
    setPassword("admin123");
    setFieldErrors({});
    setFormError(null);
  }

  return (
    <div className="min-h-screen bg-light-gray/60 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-[24px] border border-border-gray bg-pure-white shadow-card p-7 flex flex-col gap-6">
        <div className="flex flex-col items-center text-center gap-3">
          <div className="w-14 h-14 rounded-[18px] bg-primary-indigo text-pure-white flex items-center justify-center border-b-4 border-secondary-coral">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-[11px] font-bold mb-1.5">
              Admin Portal
            </span>
            <h1 className="font-headline font-extrabold text-2xl text-deep-charcoal tracking-tight">
              Masuk ke Scrolio Admin
            </h1>
            <p className="text-xs text-muted-ink mt-1">
              Kelola kurasi konten Instagram dan status publikasi Discover Feed.
            </p>
          </div>
        </div>

        {formError && <AuthAlert variant="error" message={formError} />}

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <AuthField
            id="admin-email"
            name="email"
            type="email"
            label="Email Admin"
            autoComplete="email"
            placeholder="admin@scrolio.app"
            icon={Mail}
            value={email}
            onChange={(val) => {
              setEmail(val);
              if (fieldErrors.email) {
                setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }
            }}
            error={fieldErrors.email}
            disabled={submitting}
          />

          <AuthPasswordField
            id="admin-password"
            name="password"
            label="Password"
            autoComplete="current-password"
            placeholder="Masukkan password admin"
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
            loadingLabel="Memverifikasi Role..."
            label="Masuk sebagai Admin"
          />
        </form>

        <div className="rounded-[14px] bg-warm-cream border border-border-gray p-3.5 text-xs text-muted-ink flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-headline font-bold text-deep-charcoal">
              Kredensial Admin (Dev Seed)
            </span>
            <button
              type="button"
              onClick={fillAdminDemoCredentials}
              className="text-[11px] font-bold text-primary-indigo hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/35 rounded"
            >
              Isi otomatis
            </button>
          </div>
          <p>
            Admin: <code className="font-mono text-deep-charcoal">admin@scrolio.app</code> /{" "}
            <code className="font-mono text-deep-charcoal">admin123</code>
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-muted-ink hover:text-primary-indigo transition-colors pt-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Discover Feed Pengguna</span>
        </Link>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-light-gray/60 flex items-center justify-center text-sm text-muted-ink">
          Memuat halaman login admin...
        </div>
      }
    >
      <AdminLoginForm />
    </Suspense>
  );
}
