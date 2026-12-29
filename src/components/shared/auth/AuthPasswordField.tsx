"use client";

import { useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";

interface AuthPasswordFieldProps {
  id: string;
  name: string;
  label: string;
  autoComplete?: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  helperText?: string;
  disabled?: boolean;
}

export function AuthPasswordField({
  id,
  name,
  label,
  autoComplete,
  placeholder,
  value,
  onChange,
  error,
  helperText,
  disabled = false,
}: AuthPasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const errorId = `${id}-error`;
  const helperId = `${id}-helper`;

  const describedBy = [error ? errorId : null, !error && helperText ? helperId : null]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="font-headline font-bold text-xs text-deep-charcoal"
      >
        {label}
      </label>
      <div className="relative">
        <Lock
          aria-hidden="true"
          className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
            error ? "text-secondary-coral-dark" : "text-subtle-ink"
          }`}
        />
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy || undefined}
          className={`w-full pl-10 pr-11 py-3 rounded-[14px] border-0 text-sm text-deep-charcoal placeholder:text-subtle-ink/80 transition-all focus:outline-none focus:ring-2 disabled:opacity-60 disabled:cursor-not-allowed ${
            error
              ? "bg-secondary-soft/65 ring-1 ring-secondary-coral/60 focus:ring-secondary-coral/40"
              : "bg-light-gray/80 focus:bg-light-gray/45 focus:ring-primary-indigo/25"
          }`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          disabled={disabled}
          aria-label={visible ? "Sembunyikan password" : "Lihat password"}
          aria-pressed={visible}
          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-[8px] flex items-center justify-center text-subtle-ink hover:text-deep-charcoal hover:bg-border-gray/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/35 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {error ? (
        <p id={errorId} className="text-xs font-medium text-secondary-coral-dark">
          {error}
        </p>
      ) : (
        helperText && (
          <p id={helperId} className="text-[11px] text-muted-ink">
            {helperText}
          </p>
        )
      )}
    </div>
  );
}
