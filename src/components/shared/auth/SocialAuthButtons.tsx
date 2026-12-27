"use client";

import { SOCIAL_AUTH_PROVIDERS } from "@/lib/auth-providers";
import { useLanguage } from "@/components/shared/LanguageProvider";

interface SocialAuthButtonsProps {
  mode: "login" | "register";
  nextPath?: string;
  enabledProviders?: Partial<Record<"google", boolean>>;
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="w-4 h-4 shrink-0">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function SocialAuthButtons({
  mode,
  nextPath = "/",
  enabledProviders = {},
}: SocialAuthButtonsProps) {
  const { tr } = useLanguage();
  const heading =
    mode === "login"
      ? tr("atau masuk dengan", "or sign in with")
      : tr("atau daftar dengan", "or sign up with");

  const providers = SOCIAL_AUTH_PROVIDERS.map((p) => ({
    ...p,
    enabled: Boolean(enabledProviders[p.id] ?? p.enabled),
  }));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-border-gray" />
        <span className="text-[11px] font-medium text-subtle-ink">{heading}</span>
        <span className="h-px flex-1 bg-border-gray" />
      </div>

      <div className="flex flex-col gap-2.5">
        {providers.map((provider) => {
          const href =
            nextPath && nextPath !== "/"
              ? `/api/auth/oauth/${provider.id}?next=${encodeURIComponent(nextPath)}`
              : `/api/auth/oauth/${provider.id}`;

          const buttonLabel =
            provider.id === "google"
              ? tr("Lanjutkan dengan Google", "Continue with Google")
              : provider.label;

          if (provider.enabled) {
            return (
              <a
                key={provider.id}
                href={href}
                className="w-full py-2.5 px-4 rounded-[12px] border border-border-gray bg-pure-white hover:bg-light-gray active:translate-y-[1px] text-deep-charcoal font-headline font-bold text-xs inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/35"
              >
                <GoogleIcon />
                <span>{buttonLabel}</span>
              </a>
            );
          }

          return (
            <button
              key={provider.id}
              type="button"
              disabled
              aria-disabled="true"
              title={provider.statusMessage}
              className="w-full py-2.5 px-4 rounded-[12px] border border-border-gray bg-light-gray/60 text-deep-charcoal font-headline font-bold text-xs inline-flex items-center justify-center gap-2 opacity-60 cursor-not-allowed"
            >
              <GoogleIcon />
              <span>{buttonLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
