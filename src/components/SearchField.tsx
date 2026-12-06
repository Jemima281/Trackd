"use client";

import { useRef } from "react";

// A search box with a ✕ that clears it (iPhones don't show one).
export default function SearchField({
  value,
  onValue,
  placeholder,
  className = "",
  wrapperClassName = "",
  autoFocus,
}: {
  value: string;
  onValue: (value: string) => void;
  placeholder?: string;
  className?: string; // for the <input>
  wrapperClassName?: string;
  autoFocus?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className={`relative flex ${wrapperClassName}`}>
      <input
        ref={input}
        type="search"
        value={value}
        onChange={(e) => onValue(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        className={`w-full min-w-0 pr-11 ${className}`}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onValue("");
            input.current?.focus();
          }}
          className="absolute inset-y-0 right-1.5 my-auto flex h-8 w-8 animate-pop items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      )}
    </div>
  );
}
