import { Suspense } from "react";
import { LoginForm } from "@/components/shared/auth/LoginForm";
import { JupiLoader } from "@/components/shared/JupiLoader";
import { isGoogleOAuthConfigured } from "@/lib/google-oauth";

export const dynamic = "force-dynamic";

export default function UserLoginPage() {
  const googleEnabled = isGoogleOAuthConfigured();

  return (
    <Suspense fallback={<JupiLoader fullScreen size="lg" />}>
      <LoginForm googleEnabled={googleEnabled} />
    </Suspense>
  );
}
