"use client";

interface AnswerTextareaProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  accent?: "indigo" | "coral";
}

export function AnswerTextarea({
  id,
  value,
  onChange,
  placeholder,
  accent = "indigo",
}: AnswerTextareaProps) {
  const focusClass =
    accent === "coral"
      ? "focus:border-secondary-coral focus:ring-secondary-coral/20"
      : "focus:border-primary-indigo focus:ring-primary-indigo/20";

  return (
    <textarea
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={6}
      className={`w-full rounded-[18px] border-2 border-border-gray bg-pure-white px-4 py-3.5 text-[15px] text-deep-charcoal leading-relaxed placeholder:text-subtle-ink/75 resize-y min-h-[180px] focus:outline-none focus:ring-4 transition-all ${focusClass}`}
    />
  );
}
