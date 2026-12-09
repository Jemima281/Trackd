"use client";

import { useState } from "react";
import { sharpCover } from "@/lib/cover";

// A cover image at its sharpest size, falling back to the original URL if the
// bigger one isn't available, then to `fallback`.
export default function Cover({
  src,
  className,
  fallback = null,
  lazy = true,
}: {
  src: string | null | undefined;
  className?: string;
  fallback?: React.ReactNode;
  lazy?: boolean;
}) {
  const sharp = sharpCover(src);
  const [step, setStep] = useState(0); // 0 sharp, 1 original, 2 give up
  const url = step === 0 ? sharp : step === 1 && src !== sharp ? src : null;
  if (!src || !url) return <>{fallback}</>;
  return (
    // Covers come from many hosts, so a plain <img> is simpler than next/image here.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt=""
      loading={lazy ? "lazy" : "eager"}
      decoding="async"
      onError={() => setStep((s) => (s === 0 && src !== sharp ? 1 : 2))}
      className={className}
    />
  );
}
