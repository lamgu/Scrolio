import { ArrowRight, Loader2 } from "lucide-react";

interface AuthButtonProps {
  loading: boolean;
  disabled?: boolean;
  loadingLabel: string;
  label: string;
}

export function AuthButton({
  loading,
  disabled = false,
  loadingLabel,
  label,
}: AuthButtonProps) {
  return (
    <button
      type="submit"
      disabled={disabled || loading}
      className="w-full mt-1 py-3 px-4 rounded-[14px] bg-primary-indigo hover:bg-primary-indigo-dark active:translate-y-[1px] active:border-b-0 text-pure-white font-headline font-bold text-sm border-b-2 border-primary-indigo-dark inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/40 focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed disabled:active:translate-y-0"
    >
      {loading ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{loadingLabel}</span>
        </>
      ) : (
        <>
          <span>{label}</span>
          <ArrowRight className="w-4 h-4" />
        </>
      )}
    </button>
  );
}
