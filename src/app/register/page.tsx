import { Suspense } from "react";
import { RegisterForm } from "@/components/shared/auth/RegisterForm";
import { JupiLoader } from "@/components/shared/JupiLoader";
import { isGoogleOAuthConfigured } from "@/lib/google-oauth";

export const dynamic = "force-dynamic";

export default function RegisterPage() {
  const googleEnabled = isGoogleOAuthConfigured();

  return (
    <Suspense fallback={<JupiLoader fullScreen size="lg" />}>
      <RegisterForm googleEnabled={googleEnabled} />
    </Suspense>
  );
}
