"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// Shared by every share card: an SVG drawn off-screen, turned into a PNG in
// the browser, then shown with Share / Save buttons.

export const CARD_W = 1080;
export const CARD_H = 1920;
export const CARD_FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";

// An exported image can't load anything from the web, so pictures are
// fetched and embedded as data. Null if there's none or it fails.
export async function imageAsData(url: string | null | undefined, viaProxy = false) {
  if (!url) return null;
  const src = viaProxy ? `/api/cover?url=${encodeURIComponent(url)}` : url;
  try {
    const res = await fetch(src);
    if (!res.ok) throw new Error();
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function toPng(svg: SVGSVGElement): Promise<Blob> {
  const markup = new XMLSerializer().serializeToString(svg);
  const url = URL.createObjectURL(new Blob([markup], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = new Image();
    img.decoding = "sync";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Couldn't draw the card"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = CARD_W;
    canvas.height = CARD_H;
    canvas.getContext("2d")!.drawImage(img, 0, 0, CARD_W, CARD_H);
    return await new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't save the card"))), "image/png"),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

// `card` is the SVG to export; render it only once its pictures are loaded
// (pass null until then).
export default function ShareDialog({
  label,
  filename,
  shareText,
  card,
  onClose,
}: {
  label: string;
  filename: string;
  shareText: string;
  card: React.ReactNode | null;
  onClose: () => void;
}) {
  const [png, setPng] = useState<{ blob: Blob; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const holder = useRef<HTMLDivElement>(null);
  const ready = card !== null;

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    let url: string | null = null;
    const timer = setTimeout(async () => {
      try {
        const svg = holder.current?.querySelector("svg");
        if (!svg) throw new Error("Couldn't draw the card");
        const blob = await toPng(svg);
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setPng({ blob, url });
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      }
    }, 50);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
      setPng(null);
      setError(null);
    };
  }, [ready]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation(); // don't also close the sheet underneath
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const file = png ? new File([png.blob], filename, { type: "image/png" }) : null;
  const canShareFile = !!file && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [file] });

  async function share() {
    if (!file) return;
    try {
      await navigator.share({ files: [file], text: shareText });
    } catch {
      // Share sheet closed — nothing to do.
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex animate-fade items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
      // React passes portal clicks up to whatever opened this; stop them here.
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        role="dialog"
        aria-label={label}
        className="flex max-h-full w-full max-w-sm animate-dialog flex-col items-center gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div ref={holder} aria-hidden className="pointer-events-none fixed -left-[9999px] top-0">
          {card}
        </div>

        {png ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={png.url}
            alt={label}
            className="max-h-[65vh] w-auto animate-rise rounded-2xl border border-white/10 shadow-2xl"
          />
        ) : (
          <div className="skeleton flex aspect-[9/16] max-h-[65vh] w-full items-center justify-center rounded-2xl border border-white/10 text-sm text-white/50">
            {error ?? "Making your card…"}
          </div>
        )}

        <div className="flex w-full flex-col gap-2">
          {canShareFile && (
            <button onClick={share} className="rounded-full bg-amber-400 py-3 font-bold text-black hover:bg-amber-300">
              Share
            </button>
          )}
          {png && (
            <a
              href={png.url}
              download={filename}
              className={`rounded-full py-3 text-center font-bold ${
                canShareFile
                  ? "border border-white/15 text-white/80 hover:bg-white/10"
                  : "bg-amber-400 text-black hover:bg-amber-300"
              }`}
            >
              Save image
            </a>
          )}
          <button onClick={onClose} className="py-2 text-sm text-white/50 hover:text-white">
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
