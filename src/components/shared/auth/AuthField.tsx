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
          className={`w-full pl-10 pr-4 py-2.5 rounded-[12px] border text-sm text-deep-charcoal placeholder:text-subtle-ink/80 transition-colors focus:bg-pure-white focus:outline-none focus:ring-2 disabled:opacity-60 disabled:cursor-not-allowed ${
            error
              ? "border-secondary-coral bg-secondary-soft/40 focus:ring-secondary-coral/25 focus:border-secondary-coral-dark"
              : "border-border-gray bg-light-gray/60 focus:ring-primary-indigo/25 focus:border-primary-indigo"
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
