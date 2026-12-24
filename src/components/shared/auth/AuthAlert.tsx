import { AlertCircle, CheckCircle2 } from "lucide-react";

interface AuthAlertProps {
  variant: "error" | "success";
  message: string;
}

export function AuthAlert({ variant, message }: AuthAlertProps) {
  const isError = variant === "error";

  return (
    <div
      role={isError ? "alert" : "status"}
      className={`rounded-[14px] border px-3.5 py-3 flex items-start gap-2.5 text-xs leading-relaxed ${
        isError
          ? "border-secondary-coral/40 bg-secondary-soft text-deep-charcoal"
          : "border-mint-dark/30 bg-tertiary-soft text-deep-charcoal"
      }`}
    >
      {isError ? (
        <AlertCircle className="w-4 h-4 text-secondary-coral-dark shrink-0 mt-0.5" />
      ) : (
        <CheckCircle2 className="w-4 h-4 text-mint-dark shrink-0 mt-0.5" />
      )}
      <span>{message}</span>
    </div>
  );
}
