"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { describeError } from "@/components/LoadError";
import Pager, { paginate } from "@/components/Pager";
import RankBadge from "@/components/RankBadge";
import { CATEGORIES, CATEGORY, type MediaType } from "@/lib/categories";
import { COMMON_GENRES } from "@/lib/genres";
import { shownName } from "@/lib/profile";
import { CATEGORY_SCALE, rankFor } from "@/lib/ranks";
import type { LeaderboardRow, Period } from "@/lib/stats";

const MEDALS = ["🥇", "🥈", "🥉"];
const PAGE_SIZE = 20;

const CATEGORY_FILTERS: { type: MediaType | null; label: string }[] = [
  { type: null, label: "Everything" },
  ...CATEGORIES.map((c) => ({ type: c.type, label: c.label })),
];

function Row({
  place,
  row,
  isMe,
  scale,
  category,
  action,
}: {
  place: number;
  row: LeaderboardRow;
  isMe: boolean;
  scale: number | null; // null hides the rank badge
  category: MediaType | null;
  action?: React.ReactNode;
}) {
  return (
    <div
      className={`flex animate-rise items-center gap-3 rounded-2xl border px-4 py-3 ${
        isMe ? "border-amber-400/40 bg-amber-400/[0.06]" : "border-white/10 bg-white/[0.03]"
      }`}
      style={{ animationDelay: `${Math.min((place - 1) % 20, 10) * 40}ms` }}
    >
      {row.xp > 0 && place <= 3 ? (
        <span className="w-6 text-center text-xl">{MEDALS[place - 1]}</span>
      ) : (
        <span className="w-6 text-center font-black text-white/40">{place}</span>
      )}
      <Link href={`/u/${row.username}`} className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar username={row.username} url={row.avatar_url} />
        <div className="min-w-0">
          <p className="truncate font-semibold hover:underline">
            {shownName(row)} {isMe && <span className="text-white/40">(you)</span>}
          </p>
          <p className="text-xs font-bold text-amber-400">{row.xp.toLocaleString()} XP</p>
        </div>
      </Link>
      {scale !== null && (
        <RankBadge rank={rankFor(row.xp, scale)} category={category ?? undefined} size="sm" />
      )}
      {action}
    </div>
  );
}

// A leaderboard with This week / All time and category filters. `load`
// fetches the rows; change `reloadKey` to refetch (e.g. after friends change).
export default function Leaderboard({
  title = "Leaderboard",
  load,
  reloadKey,
  meId,
  rowAction,
  empty,
  heading,
}: {
  title?: string;
  heading?: React.ReactNode; // replaces the title, e.g. a Friends/Everyone switch
  load: (period: Period, category: MediaType | null, genre: string | null) => Promise<LeaderboardRow[]>;
  reloadKey?: unknown;
  meId: string;
  rowAction?: (row: LeaderboardRow) => React.ReactNode;
  empty?: React.ReactNode;
}) {
  const [period, setPeriod] = useState<Period>("week");
  const [category, setCategory] = useState<MediaType | null>(null);
  const [genre, setGenre] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Genre rankings are all-time only.
    load(genre ? "all" : period, category, genre)
      .then((r) => {
        if (cancelled) return;
        setRows(r);
        setError(null);
      })
      .catch((err) => !cancelled && setError(describeError(err)));
    return () => {
      cancelled = true;
    };
  }, [load, period, category, genre, reloadKey]);

  // Badges show all-time rank (in the chosen category); weekly XP and
  // genre-only XP aren't ranks.
  const allTime = period === "all" || genre !== null;
  const scale = allTime && !genre ? (category ? CATEGORY_SCALE[category] : 1) : null;
  const { pageItems, pageCount, current } = paginate(rows ?? [], page, PAGE_SIZE);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        {heading ?? <h2 className="min-w-0 text-xl font-black leading-tight">{title}</h2>}
        <div className="flex shrink-0 gap-1 rounded-full border border-white/10 p-1">
          {(["week", "all"] as const).map((p) => (
            <button
              key={p}
              onClick={() => {
                setPeriod(p);
                if (p === "week") setGenre(null);
                setPage(1);
              }}
              className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold transition ${
                (p === "all") === allTime ? "bg-white text-black" : "text-white/60 hover:text-white"
              }`}
            >
              {p === "week" ? "This week" : "All time"}
            </button>
          ))}
        </div>
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
        {CATEGORY_FILTERS.map((c) => (
          <button
            key={c.label}
            onClick={() => {
              setCategory(c.type);
              setPage(1);
            }}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${
              category === c.type
                ? "bg-amber-400 text-black"
                : "border border-white/15 text-white/70 hover:bg-white/10"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <select
        aria-label="Genre"
        value={genre ?? ""}
        onChange={(e) => {
          setGenre(e.target.value || null);
          setPage(1);
        }}
        className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-amber-400 [&>option]:bg-[#15151c]"
      >
        <option value="">All genres</option>
        {COMMON_GENRES.map((g) => (
          <option key={g} value={g}>
            {g}
          </option>
        ))}
      </select>
      <p className="text-xs text-white/40">
        {genre
          ? `All-time XP from ${genre} titles.`
          : period === "week"
            ? "XP earned since Monday. Resets every week."
            : "All-time XP."}
      </p>

      {error ? (
        <p className="break-words rounded-xl bg-white/5 px-4 py-3 text-center font-mono text-xs text-red-300/80">
          Couldn&apos;t load the leaderboard: {error}
        </p>
      ) : !rows ? (
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-16 rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
        {(() => {
          // On the global board, say where you stand without paging to it.
          const me = rows.find((r) => r.user_id === meId);
          return me?.place ? (
            <p className="animate-rise rounded-2xl border border-amber-400/30 bg-amber-400/[0.07] px-4 py-3 text-sm">
              You&apos;re <b className="text-amber-400">#{me.place.toLocaleString()}</b> on Shuin
              {category ? ` for ${CATEGORY[category].label}` : ""}
              {genre ? ` in ${genre}` : ""} {period === "week" && !genre ? "this week" : ""}
            </p>
          ) : null;
        })()}
        {pageItems.map((row, i) => (
          <Row
            key={row.user_id}
            place={row.place ?? (current - 1) * PAGE_SIZE + i + 1}
            row={row}
            isMe={row.user_id === meId}
            scale={scale}
            category={category}
            action={rowAction?.(row)}
          />
        ))}
        </>
      )}
      <Pager page={current} pageCount={pageCount} onChange={setPage} />
      {empty}
    </section>
  );
}
