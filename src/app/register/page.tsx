import { Suspense } from "react";
import { RegisterForm } from "@/components/shared/auth/RegisterForm";
import { isGoogleOAuthConfigured } from "@/lib/google-oauth";

export const dynamic = "force-dynamic";

export default function RegisterPage() {
  const googleEnabled = isGoogleOAuthConfigured();

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-pure-white flex items-center justify-center text-sm text-muted-ink">
          Memuat halaman registrasi...
        </div>
      }
    >
      <RegisterForm googleEnabled={googleEnabled} />
    </Suspense>
  );
}
