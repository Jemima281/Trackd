"use client";

import { useState } from "react";
import { statusLabel, STATUS_STYLES, type Entry } from "@/lib/entries";
import { formatRating } from "@/lib/rating";
import { CATEGORY } from "@/lib/categories";
import type { MediaResult } from "@/lib/search";


export default function MediaCard({
  item,
  entry,
  onClick,
  index = 0,
}: {
  item: MediaResult;
  entry?: Entry | null;
  onClick?: () => void;
  index?: number; // position in its grid, for a staggered entrance
}) {
  const [broken, setBroken] = useState(false);

  return (
    <button
      onClick={onClick}
      className="group flex w-full min-w-0 animate-rise flex-col gap-2 text-left"
      style={{ animationDelay: `${Math.min(index, 18) * 28}ms` }}
    >
      <div className="lift relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-white/10 bg-white/5 shadow-black/60 transition-[border-color,box-shadow] duration-300 group-hover:border-amber-400/60 group-hover:shadow-xl">
        {item.cover && !broken ? (
          // Covers come from many hosts, so a plain <img> is simpler than next/image here.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.cover}
            alt=""
            loading="lazy"
            onError={() => setBroken(true)}
            className="h-full w-full object-cover transition-transform duration-500 ease-[var(--ease-out-soft)] group-hover:scale-[1.05]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-4xl opacity-40">
            {CATEGORY[item.type].icon}
          </div>
        )}
        {entry && (
          <span
            className={`absolute left-1.5 top-1.5 animate-fade rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${STATUS_STYLES[entry.status].badge}`}
          >
            {statusLabel(entry.status, item.type)}
          </span>
        )}
        {entry?.rating != null && (
          <span className="absolute bottom-1.5 right-1.5 rounded-full bg-black/80 px-2 py-0.5 text-xs font-bold text-amber-400">
            ★ {formatRating(entry.rating)}
          </span>
        )}
      </div>
      <div className="min-w-0">
        <p className="line-clamp-2 text-sm font-semibold leading-snug">{item.title}</p>
        {item.subtitle && <p className="truncate text-xs text-white/60">{item.subtitle}</p>}
        <p className="truncate text-xs text-white/40">
          {[item.year, item.details].filter(Boolean).join(" · ")}
        </p>
      </div>
    </button>
  );
}
