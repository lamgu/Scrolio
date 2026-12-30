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
      onFocus={(e) => {
        const el = e.currentTarget;
        window.setTimeout(() => {
          el.scrollIntoView({ block: "nearest", behavior: "smooth" });
        }, 120);
      }}
      placeholder={placeholder}
      rows={6}
      className={`w-full flex-1 h-full sm:h-auto rounded-[16px] sm:rounded-[18px] border-2 border-border-gray bg-pure-white px-3.5 py-2.5 sm:px-4 sm:py-3.5 text-[16px] sm:text-[15px] text-deep-charcoal leading-relaxed placeholder:text-subtle-ink/75 resize-none sm:resize-y min-h-[76px] sm:min-h-[180px] overflow-y-auto focus:outline-none focus:ring-4 transition-all ${focusClass}`}
    />
  );
}
