import { Suspense } from "react";
import { ForgotPasswordForm } from "@/components/shared/auth/ForgotPasswordForm";
import { JupiLoader } from "@/components/shared/JupiLoader";

export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<JupiLoader fullScreen size="lg" />}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
