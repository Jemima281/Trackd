"use client";

import { useEffect, useRef, useState } from "react";
import AnimatedNumber from "@/components/AnimatedNumber";

// How far through something you are: a big count you can tap to type,
// −/+ that speed up when held, a bar to drag when the total is known, and
// quick jumps. Matches the rating picker below it.
export default function ProgressPicker({
  label,
  value,
  total,
  max,
  suffix,
  onChange,
  extra,
  hint,
  finishLabel,
}: {
  label: string; // "Episodes watched"
  value: number;
  total: number | null; // known length, if any
  max: number; // highest allowed value
  suffix?: string; // "%" in percent mode
  onChange: (value: number) => void;
  extra?: React.ReactNode; // e.g. the pages/% switch
  hint?: React.ReactNode;
  finishLabel?: string; // the jump-to-the-end button, default "All 24 ✓"
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const clamp = (n: number) => Math.max(0, Math.min(max, Math.round(n)));
  const set = (n: number) => onChange(clamp(n));

  // Hold −/+ to keep going, faster the longer it's held.
  const hold = useRef<{ timer: ReturnType<typeof setTimeout> | null; latest: number }>({ timer: null, latest: value });
  useEffect(() => {
    hold.current.latest = value;
  }, [value]);
  const stop = () => {
    if (hold.current.timer) clearTimeout(hold.current.timer);
    hold.current.timer = null;
  };
  const start = (dir: 1 | -1) => {
    stop();
    set(hold.current.latest + dir);
    let delay = 380;
    const tick = () => {
      hold.current.latest = clamp(hold.current.latest + dir);
      onChange(hold.current.latest);
      delay = Math.max(45, delay * 0.82);
      hold.current.timer = setTimeout(tick, delay);
    };
    hold.current.timer = setTimeout(tick, delay);
  };
  useEffect(() => stop, []);

  const pct = total ? Math.min(100, (value / total) * 100) : 0;
  const done = !!total && value >= total;
  const stepButton = "flex h-12 w-12 shrink-0 select-none items-center justify-center rounded-full border border-white/15 text-2xl text-white/75 hover:bg-white/10 touch-manipulation";

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-white/70">{label}</span>
        {extra}
      </div>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          aria-label="One less"
          onPointerDown={() => start(-1)}
          onPointerUp={stop}
          onPointerLeave={stop}
          onPointerCancel={stop}
          onContextMenu={(e) => e.preventDefault()}
          disabled={value <= 0}
          className={`${stepButton} disabled:opacity-30`}
        >
          −
        </button>

        <div className="flex min-w-0 flex-col items-center">
          {editing ? (
            <input
              autoFocus
              type="number"
              inputMode="numeric"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => {
                if (draft !== "") set(Number(draft) || 0);
                setEditing(false);
              }}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              aria-label={label}
              className="w-32 rounded-xl border border-amber-400/60 bg-white/5 py-1 text-center text-4xl font-black tabular-nums outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraft(String(value));
                setEditing(true);
              }}
              aria-label={`${label}: ${value}. Tap to type a number`}
              className="rounded-xl px-2 text-center"
            >
              <span className={`text-5xl font-black tabular-nums ${done ? "text-emerald-400" : value ? "text-white" : "text-white/25"}`}>
                <AnimatedNumber value={value} duration={250} />
              </span>
              {suffix ? (
                <span className="text-2xl font-black text-white/40">{suffix}</span>
              ) : (
                total != null && <span className="text-lg font-bold text-white/30"> / {total.toLocaleString()}</span>
              )}
            </button>
          )}
          <span className="text-[11px] text-white/35">{editing ? "Type a number" : "Tap to type"}</span>
        </div>

        <button
          type="button"
          aria-label="One more"
          onPointerDown={() => start(1)}
          onPointerUp={stop}
          onPointerLeave={stop}
          onPointerCancel={stop}
          onContextMenu={(e) => e.preventDefault()}
          disabled={value >= max}
          className={`${stepButton} disabled:opacity-30`}
        >
          +
        </button>
      </div>

      {total ? (
        <input
          type="range"
          min={0}
          max={total}
          step={1}
          value={Math.min(value, total)}
          aria-label={`${label} slider`}
          onChange={(e) => set(Number(e.target.value))}
          className="rating-slider w-full"
          style={{ "--fill": `${pct}%` } as React.CSSProperties}
        />
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {[1, 5, 10].map((n) =>
          value + n <= max ? (
            <button
              key={n}
              type="button"
              onClick={() => set(value + n)}
              className="rounded-full border border-white/15 px-3 py-1 text-xs font-bold text-white/70 hover:bg-white/10"
            >
              +{n}
            </button>
          ) : null,
        )}
        {total && !done ? (
          <button
            type="button"
            onClick={() => set(total)}
            className="ml-auto rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-bold text-emerald-300 hover:bg-emerald-400/25"
          >
            {finishLabel ?? `All ${total.toLocaleString()} ✓`}
          </button>
        ) : value > 0 ? (
          <button type="button" onClick={() => set(0)} className="ml-auto px-2 py-1 text-xs text-white/40 hover:text-white">
            Reset
          </button>
        ) : null}
      </div>

      {hint && <p className="-mt-1 text-xs leading-relaxed text-white/40">{hint}</p>}
    </div>
  );
}
