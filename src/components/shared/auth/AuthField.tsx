import type { LucideIcon } from "lucide-react";

interface AuthFieldProps {
  id: string;
  name: string;
  label: string;
  type?: "text" | "email";
  autoComplete?: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  icon: LucideIcon;
  error?: string;
  disabled?: boolean;
}

export function AuthField({
  id,
  name,
  label,
  type = "text",
  autoComplete,
  placeholder,
  value,
  onChange,
  icon: Icon,
  error,
  disabled = false,
}: AuthFieldProps) {
  const errorId = `${id}-error`;

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="font-headline font-bold text-xs text-deep-charcoal"
      >
        {label}
      </label>
      <div className="relative">
        <Icon
          aria-hidden="true"
          className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
            error ? "text-secondary-coral-dark" : "text-subtle-ink"
          }`}
        />
        <input
          id={id}
          name={name}
          type={type}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={`w-full pl-10 pr-4 py-3 rounded-[14px] border-0 text-sm text-deep-charcoal placeholder:text-subtle-ink/80 transition-all focus:outline-none focus:ring-2 disabled:opacity-60 disabled:cursor-not-allowed ${
            error
              ? "bg-secondary-soft/65 ring-1 ring-secondary-coral/60 focus:ring-secondary-coral/40"
              : "bg-light-gray/80 focus:bg-light-gray/45 focus:ring-primary-indigo/25"
          }`}
        />
      </div>
      {error && (
        <p id={errorId} className="text-xs font-medium text-secondary-coral-dark">
          {error}
        </p>
      )}
    </div>
  );
}
