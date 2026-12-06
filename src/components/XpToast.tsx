"use client";

import { useEffect, useState } from "react";

// "+722 XP · Frieren" floating up after something is logged. Anything can
// trigger one with showXp().

const EVENT = "shuin:xp";
type Toast = { id: number; xp: number; title: string };

export function showXp(xp: number, title: string) {
  if (xp <= 0) return;
  window.dispatchEvent(new CustomEvent<Omit<Toast, "id">>(EVENT, { detail: { xp, title } }));
  // A tiny buzz on phones that support it.
  try {
    navigator.vibrate?.(12);
  } catch {}
}

export default function XpToast() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  useEffect(() => {
    let n = 0;
    const onXp = (e: Event) => {
      const t = { id: ++n, ...(e as CustomEvent<Omit<Toast, "id">>).detail };
      setToasts((list) => [...list.slice(-2), t]);
      setTimeout(() => setToasts((list) => list.filter((x) => x.id !== t.id)), 2700);
    };
    window.addEventListener(EVENT, onXp);
    return () => window.removeEventListener(EVENT, onXp);
  }, []);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 sm:bottom-8">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="xp-toast absolute left-1/2 flex max-w-[90vw] items-center gap-2 whitespace-nowrap rounded-full border border-amber-300/50 bg-gradient-to-r from-amber-400 to-orange-400 px-5 py-2.5 font-black text-black shadow-[0_12px_40px_-8px_rgb(251_191_36/0.7)]"
        >
          <span className="text-lg">+{t.xp.toLocaleString()} XP</span>
          <span className="truncate text-sm font-semibold text-black/70">{t.title}</span>
        </div>
      ))}
    </div>
  );
}
