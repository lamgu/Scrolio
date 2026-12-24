import { Suspense } from "react";
import { LoginForm } from "@/components/shared/auth/LoginForm";
import { isGoogleOAuthConfigured } from "@/lib/google-oauth";

export const dynamic = "force-dynamic";

export default function UserLoginPage() {
  const googleEnabled = isGoogleOAuthConfigured();

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-pure-white flex items-center justify-center text-sm text-muted-ink">
          Memuat halaman login...
        </div>
      }
    >
      <LoginForm googleEnabled={googleEnabled} />
    </Suspense>
  );
}
