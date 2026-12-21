"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, Lock, Mail, ShieldCheck } from "lucide-react";

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isForbidden = searchParams.get("error") === "forbidden";
  const nextPath = searchParams.get("next") || "/admin";

  const [email, setEmail] = useState("admin@scrolio.app");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState<string | null>(
    isForbidden
      ? "Akses ditolak. Akun pengguna biasa tidak diizinkan membuka Admin Dashboard."
      : null
  );
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, requireAdmin: true }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login admin gagal.");
        return;
      }

      router.push(nextPath.startsWith("/admin") ? nextPath : "/admin");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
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

        {error && (
          <div className="rounded-[14px] border border-secondary-coral/40 bg-secondary-soft px-3.5 py-3 flex items-start gap-2.5 text-xs text-deep-charcoal">
            <AlertCircle className="w-4 h-4 text-secondary-coral-dark shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="admin-email"
              className="font-headline font-bold text-xs text-deep-charcoal"
            >
              Email Admin
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-subtle-ink absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@scrolio.app"
                className="w-full pl-10 pr-4 py-2.5 rounded-[12px] border border-border-gray bg-light-gray/60 text-sm text-deep-charcoal focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-primary-indigo/25 focus:border-primary-indigo"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="admin-password"
              className="font-headline font-bold text-xs text-deep-charcoal"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-subtle-ink absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password admin"
                className="w-full pl-10 pr-4 py-2.5 rounded-[12px] border border-border-gray bg-light-gray/60 text-sm text-deep-charcoal focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-primary-indigo/25 focus:border-primary-indigo"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-1 py-3 px-4 rounded-[14px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-sm border-b-2 border-primary-indigo-dark transition-colors disabled:opacity-60"
          >
            {submitting ? "Memverifikasi Role..." : "Masuk sebagai Admin"}
          </button>
        </form>

        <div className="rounded-[14px] bg-warm-cream border border-border-gray p-3.5 text-xs text-muted-ink flex flex-col gap-1">
          <span className="font-headline font-bold text-deep-charcoal">
            Kredensial Admin (Development Seed)
          </span>
          <p>
            Email: <code className="font-mono text-deep-charcoal">admin@scrolio.app</code>
          </p>
          <p>
            Password: <code className="font-mono text-deep-charcoal">admin123</code>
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
