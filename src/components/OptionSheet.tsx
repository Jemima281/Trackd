"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export type Option<T extends string> = { value: T; label: string; count?: number };

// A filter "chip" that opens a sheet of choices (bottom sheet on phones, a
// small dialog on bigger screens). Replaces native <select>s, which look
// different on every device. The chip lights up when it isn't on its default.
export default function OptionSheet<T extends string>({
  title,
  icon,
  value,
  options,
  onChange,
  defaultValue,
  chipLabel,
}: {
  title: string;
  icon?: React.ReactNode;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  defaultValue?: T;
  chipLabel?: string; // what the chip says while on its default ("Genre")
}) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const current = options.find((o) => o.value === value);
  const active = defaultValue !== undefined && value !== defaultValue;
  const label = !active && chipLabel ? chipLabel : (current?.label ?? chipLabel ?? title);

  function close() {
    setClosing(true);
    setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, 200);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`${title}: ${current?.label ?? ""}`}
        className={`flex shrink-0 items-center gap-1.5 rounded-full border py-1.5 pl-3 pr-2.5 text-sm font-medium transition ${
          active
            ? "border-amber-400/60 bg-amber-400/15 text-amber-300"
            : "border-white/15 bg-white/[0.04] text-white/80 hover:bg-white/10"
        }`}
      >
        {icon && <span className="opacity-80">{icon}</span>}
        <span className="max-w-[11rem] truncate">{label}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="opacity-60">
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open &&
        createPortal(
          <div
            className={`fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4 ${
              closing ? "animate-fade-out" : "animate-fade"
            }`}
            onClick={close}
          >
            <div
              role="dialog"
              aria-label={title}
              onClick={(e) => e.stopPropagation()}
              className={`flex max-h-[75vh] w-full flex-col rounded-t-3xl border border-white/10 bg-[#15151c] pb-[env(safe-area-inset-bottom)] shadow-2xl sm:max-w-sm sm:rounded-3xl ${
                closing ? "animate-sheet-out sm:animate-dialog-out" : "animate-sheet sm:animate-dialog"
              }`}
            >
              <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/20 sm:hidden" />
              <div className="flex items-center justify-between px-5 pb-2 pt-3">
                <h3 className="text-base font-black">{title}</h3>
                {active && (
                  <button
                    onClick={() => {
                      onChange(defaultValue!);
                      close();
                    }}
                    className="text-sm font-semibold text-amber-400"
                  >
                    Reset
                  </button>
                )}
              </div>
              <ul className="overflow-y-auto px-2 pb-3">
                {options.map((o) => {
                  const selected = o.value === value;
                  return (
                    <li key={o.value}>
                      <button
                        onClick={() => {
                          onChange(o.value);
                          close();
                        }}
                        className={`flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition ${
                          selected ? "bg-amber-400/10 text-white" : "text-white/80 hover:bg-white/5"
                        }`}
                      >
                        <span className="flex-1 font-medium">{o.label}</span>
                        {o.count !== undefined && (
                          <span className="text-xs tabular-nums text-white/40">{o.count.toLocaleString()}</span>
                        )}
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full border transition ${
                            selected ? "border-amber-400 bg-amber-400 text-black" : "border-white/20"
                          }`}
                        >
                          {selected && (
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5">
                              <path d="m5 12 5 5 9-10" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

export const SortIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" />
  </svg>
);
export const StarIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
    <path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
  </svg>
);
export const TagIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" />
    <circle cx="7.5" cy="7.5" r="1.5" />
  </svg>
);
