"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Lock, Mail, ShieldCheck } from "lucide-react";

export default function UserLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("maya@scrolio.app");
  const [password, setPassword] = useState("scrolio123");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, requireAdmin: false }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login gagal. Periksa kembali kredensial Anda.");
        return;
      }

      // After login, user goes directly to Discover Feed (/)
      router.push("/");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-pure-white flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-[24px] border border-border-gray bg-pure-white shadow-card p-7 flex flex-col gap-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center gap-3">
          <div className="w-16 h-16 rounded-full bg-warm-cream border-2 border-primary-soft p-1">
            <img
              src="/images/scrolio-mascot.png"
              alt="Scrolio Mascot"
              className="w-full h-full rounded-full object-cover"
            />
          </div>
          <div>
            <h1 className="font-headline font-extrabold text-2xl text-primary-indigo tracking-tight">
              scrolio.
            </h1>
            <p className="text-sm font-medium text-muted-ink mt-1">
              Don&apos;t Just Scroll. Think.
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
              htmlFor="user-email"
              className="font-headline font-bold text-xs text-deep-charcoal"
            >
              Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-subtle-ink absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="user-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@scrolio.app"
                className="w-full pl-10 pr-4 py-2.5 rounded-[12px] border border-border-gray bg-light-gray/60 text-sm text-deep-charcoal focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-primary-indigo/25 focus:border-primary-indigo"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="user-password"
              className="font-headline font-bold text-xs text-deep-charcoal"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-subtle-ink absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="user-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="w-full pl-10 pr-4 py-2.5 rounded-[12px] border border-border-gray bg-light-gray/60 text-sm text-deep-charcoal focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-primary-indigo/25 focus:border-primary-indigo"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-1 py-3 px-4 rounded-[14px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-sm border-b-2 border-primary-indigo-dark inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            <span>{submitting ? "Memproses..." : "Masuk ke Discover Feed"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Dev Demo Hint */}
        <div className="rounded-[14px] bg-warm-cream border border-border-gray p-3.5 text-xs text-muted-ink flex flex-col gap-1.5">
          <span className="font-headline font-bold text-deep-charcoal">
            Akun Prototype (Development Seed)
          </span>
          <p>
            Learner: <code className="font-mono text-deep-charcoal">maya@scrolio.app</code> /{" "}
            <code className="font-mono text-deep-charcoal">scrolio123</code>
          </p>
        </div>

        <div className="flex items-center justify-between text-xs pt-2 border-t border-border-gray">
          <Link href="/" className="font-semibold text-muted-ink hover:text-deep-charcoal">
            Kembali ke Discover Feed
          </Link>
          <Link
            href="/admin/login"
            className="inline-flex items-center gap-1 font-semibold text-primary-indigo hover:underline"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Login Admin</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
