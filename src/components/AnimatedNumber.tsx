"use client";

import { useEffect, useRef, useState } from "react";

// A number that counts to its new value instead of jumping.
export default function AnimatedNumber({
  value,
  from: start,
  duration = 600,
  format = (n: number) => n.toLocaleString(),
}: {
  value: number;
  from?: number; // count up from here on first show (default: no count-up)
  duration?: number;
  format?: (n: number) => string;
}) {
  const [shown, setShown] = useState(start ?? value);
  const from = useRef(start ?? value);
  useEffect(() => {
    const start = performance.now();
    const begin = from.current;
    if (begin === value || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = value;
      setShown(value);
      return;
    }
    let frame = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - k, 4);
      const n = Math.round(begin + (value - begin) * eased);
      from.current = n;
      setShown(n);
      if (k < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);
  return <span className="tabular-nums">{format(shown)}</span>;
}
