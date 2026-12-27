"use client";

import { useEffect, useRef } from "react";

interface OtpCodeInputProps {
  length?: number;
  value: string;
  onChange: (nextCode: string) => void;
  onComplete?: (fullCode: string) => void;
  disabled?: boolean;
  hasError?: boolean;
  autoFocus?: boolean;
}

/**
 * 6 separate digit boxes that behave seamlessly as a single OTP input:
 * - Auto-advances on typing a digit
 * - Backspace clears current box or steps back to previous box
 * - Paste distributes all digits across boxes at once
 * - ArrowLeft / ArrowRight move cleanly between boxes
 */
export function OtpCodeInput({
  length = 6,
  value,
  onChange,
  onComplete,
  disabled = false,
  hasError = false,
  autoFocus = true,
}: OtpCodeInputProps) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const digits = Array.from({ length }, (_, idx) => value[idx] || "");

  useEffect(() => {
    if (autoFocus && !disabled) {
      inputRefs.current[0]?.focus();
    }
  }, [autoFocus, disabled]);

  function focusIndex(idx: number) {
    const clamped = Math.max(0, Math.min(length - 1, idx));
    const el = inputRefs.current[clamped];
    if (el) {
      el.focus();
      el.select();
    }
  }

  function commitDigits(nextArr: string[], focusTargetIdx?: number) {
    const joined = nextArr.join("").slice(0, length);
    onChange(joined);
    if (typeof focusTargetIdx === "number") {
      focusIndex(focusTargetIdx);
    }
    if (joined.length === length && /^\d+$/.test(joined)) {
      onComplete?.(joined);
    }
  }

  function handleInputChange(index: number, raw: string) {
    if (disabled) return;
    const onlyDigits = raw.replace(/\D/g, "");

    if (!onlyDigits) {
      const next = [...digits];
      next[index] = "";
      commitDigits(next);
      return;
    }

    // Handle multi-digit paste/autofill directly inside onChange
    if (onlyDigits.length > 1) {
      const next = [...digits];
      let cursor = index;
      for (const ch of onlyDigits) {
        if (cursor >= length) break;
        next[cursor] = ch;
        cursor += 1;
      }
      commitDigits(next, Math.min(cursor, length - 1));
      return;
    }

    const next = [...digits];
    next[index] = onlyDigits[0];
    const nextFocus = index < length - 1 ? index + 1 : index;
    commitDigits(next, nextFocus);
  }

  function handleKeyDown(
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) {
    if (disabled) return;

    if (e.key === "Backspace") {
      e.preventDefault();
      const next = [...digits];
      if (next[index]) {
        next[index] = "";
        commitDigits(next, index);
      } else if (index > 0) {
        next[index - 1] = "";
        commitDigits(next, index - 1);
      }
      return;
    }

    if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      focusIndex(index - 1);
      return;
    }

    if (e.key === "ArrowRight" && index < length - 1) {
      e.preventDefault();
      focusIndex(index + 1);
      return;
    }

    if (e.key === "Delete") {
      e.preventDefault();
      const next = [...digits];
      next[index] = "";
      commitDigits(next, index);
    }
  }

  function handlePaste(
    index: number,
    e: React.ClipboardEvent<HTMLInputElement>
  ) {
    if (disabled) return;
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;

    const next = [...digits];
    // If pasting a full 6-digit code, always fill from box 0
    const startIdx = pasted.length >= length ? 0 : index;
    let cursor = startIdx;
    for (const ch of pasted) {
      if (cursor >= length) break;
      next[cursor] = ch;
      cursor += 1;
    }
    commitDigits(next, Math.min(cursor, length - 1));
  }

  return (
    <div
      role="group"
      aria-label="Kode verifikasi 6 digit"
      className="grid grid-cols-6 gap-2 sm:gap-2.5 w-full"
    >
      {digits.map((digit, index) => {
        const isFilled = Boolean(digit);
        return (
          <input
            key={index}
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            maxLength={length}
            value={digit}
            disabled={disabled}
            aria-label={`Digit ${index + 1}`}
            onChange={(e) => handleInputChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={(e) => handlePaste(index, e)}
            onFocus={(e) => e.currentTarget.select()}
            className={`w-full aspect-square max-h-14 rounded-[14px] border-2 text-center font-mono text-xl sm:text-2xl font-extrabold text-deep-charcoal bg-pure-white transition-all focus:outline-none focus:ring-4 disabled:opacity-55 ${
              hasError
                ? "border-secondary-coral bg-secondary-soft/30 focus:border-secondary-coral focus:ring-secondary-coral/15"
                : isFilled
                ? "border-primary-indigo bg-primary-soft/40 focus:border-primary-indigo focus:ring-primary-indigo/15"
                : "border-border-gray hover:border-primary-indigo/40 focus:border-primary-indigo focus:ring-primary-indigo/15"
            }`}
          />
        );
      })}
    </div>
  );
}
