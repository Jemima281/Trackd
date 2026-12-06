"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import {
  deleteEntry,
  saveEntry,
  statusLabel,
  STATUS_STYLES,
  STATUSES,
  type Entry,
  type Status,
} from "@/lib/entries";
import RatingPicker from "@/components/RatingPicker";
import AnimatedNumber from "@/components/AnimatedNumber";
import { showXp } from "@/components/XpToast";
import { CATEGORY } from "@/lib/categories";
import type { MediaResult } from "@/lib/search";
import { MAX_UNKNOWN_UNITS, UNIT_NAMES, xpFor } from "@/lib/xp";
import { discussionHref, postCounts, rememberMedia } from "@/lib/forum";

// Pop-up for adding an item to your Dex or changing how it's logged.
export default function LogSheet({
  media,
  entry,
  onClose,
  onSaved,
  onDeleted,
}: {
  media: MediaResult;
  entry: Entry | null;
  onClose: () => void;
  onSaved: (entry: Entry) => void;
  onDeleted: (mediaKey: string) => void;
}) {
  const { user } = useAuth();
  const [status, setStatus] = useState<Status | null>(entry?.status ?? null);
  const [rating, setRating] = useState<number | null>(entry?.rating ?? null);
  const [progress, setProgress] = useState<number>(entry?.progress ?? 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isMovie = media.type === "movie";

  // Slide away before unmounting, rather than vanishing.
  const [closing, setClosing] = useState(false);
  const close = useCallback(() => {
    setClosing(true);
    setTimeout(onClose, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 230);
  }, [onClose]);

  // How many posts this title's discussion has (quietly 0 if unavailable).
  const [posts, setPosts] = useState<number | null>(null);
  useEffect(() => {
    let cancelled = false;
    postCounts([media.key])
      .then((m) => !cancelled && setPosts(m.get(media.key) ?? 0))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [media.key]);

  // Movies and TV don't include their length in search results, and ongoing
  // series have no official total, so look those up when the sheet opens.
  const [length, setLength] = useState<
    Pick<MediaResult, "totalUnits" | "unitMinutes"> & { maxUnits?: number; ongoing?: boolean; year?: number | null; genres?: string[] }
  >({ totalUnits: media.totalUnits, unitMinutes: media.unitMinutes });
  // Manga keep getting new chapters, so a saved chapter count can be out of
  // date: check again every time (the server caches it for a day).
  const [checkedComic, setCheckedComic] = useState(false);
  const isComic = media.key.startsWith("anilist:") && media.type === "manga";
  const needsLength =
    length.unitMinutes === undefined ||
    (isComic && !checkedComic) ||
    (!isMovie && length.totalUnits == null && length.maxUnits === undefined);
  useEffect(() => {
    if (!needsLength) return;
    let cancelled = false;
    fetch(`/api/details?key=${encodeURIComponent(media.key)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((found) => {
        if (cancelled) return;
        setCheckedComic(true);
        setLength(found);
      })
      .catch(
        () =>
          !cancelled &&
          (setCheckedComic(true),
          setLength((prev) => ({
            totalUnits: prev.totalUnits ?? null,
            unitMinutes: prev.unitMinutes ?? null,
            maxUnits: prev.maxUnits ?? MAX_UNKNOWN_UNITS,
          }))),
      );
    return () => {
      cancelled = true;
    };
  }, [needsLength, media.key]);

  const total = length.totalUnits ?? null;
  // Highest progress allowed: the real total, or a safe cap for ongoing series.
  // An ongoing series' count is "so far", so allow going a little past it.
  // Games too: "time to beat" is the main story, and people play past it.
  const limit = length.ongoing || media.type === "game"
    ? Math.max(total ?? 0, length.maxUnits ?? MAX_UNKNOWN_UNITS)
    : (total ?? length.maxUnits ?? MAX_UNKNOWN_UNITS);
  // Completed with a known total means all of it, even if the total arrived
  // after "Completed" was tapped.
  const allDone = status === "completed" && !!total;
  const shownProgress = allDone ? total : Math.min(progress, limit);
  const xp = status ? xpFor(status, shownProgress, length.unitMinutes ?? null) : 0;
  // Books: e-readers show % rather than pages, so progress can be typed as either.
  const [inPercent, setInPercent] = useState(false);
  const percent = inPercent && media.type === "book" && !!total;

  function pickStatus(s: Status) {
    setStatus(s);
    // Finishing something means you got through all of it.
    if (s === "completed" && total) setProgress(total);
    else if (isMovie) setProgress(s === "completed" ? 1 : 0);
  }

  // Close on Escape.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  async function save() {
    if (!user || !status) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await saveEntry(
        user.id,
        {
          ...media,
          // Some lookups know more than the search did (Steam: year, genres).
          year: media.year ?? length.year ?? null,
          genres: media.genres?.length ? media.genres : (length.genres ?? []),
          totalUnits: total,
          unitMinutes: length.unitMinutes ?? null,
        },
        status,
        rating,
        shownProgress,
        entry,
      );
      onSaved(saved);
      showXp(saved.xp - (entry?.xp ?? 0), media.title);
      close();
    } catch {
      setError("Couldn't save. Try again in a moment.");
      setBusy(false);
    }
  }

  async function remove() {
    if (!entry) return;
    setBusy(true);
    setError(null);
    try {
      await deleteEntry(entry.id);
      onDeleted(media.key);
      close();
    } catch {
      setError("Couldn't remove it. Try again in a moment.");
      setBusy(false);
    }
  }

  return (
    <div
      className={`fixed inset-0 z-20 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center ${closing ? "animate-fade-out" : "animate-fade"}`}
      onClick={close}
    >
      <div
        role="dialog"
        aria-label={`Log ${media.title}`}
        className={`relative flex max-h-[90vh] w-full max-w-md flex-col gap-5 overflow-y-auto rounded-t-3xl border border-white/10 bg-[#15151c] p-6 pt-7 pb-[calc(2.5rem+env(safe-area-inset-bottom))] shadow-[0_-20px_60px_-20px_rgb(0_0_0/0.8)] sm:rounded-3xl sm:pb-6 ${
          closing ? "animate-sheet-out sm:animate-dialog-out" : "animate-sheet sm:animate-dialog"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex gap-4">
          {media.cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={media.cover}
              alt=""
              className="aspect-[2/3] w-20 shrink-0 rounded-lg object-cover"
            />
          )}
          <div className="flex min-w-0 flex-col">
            <h2 className="text-xl font-black leading-tight">{media.title}</h2>
            {media.subtitle && <p className="text-sm text-white/60">{media.subtitle}</p>}
            <p className="text-sm text-white/40">
              {[media.year, media.details].filter(Boolean).join(" · ")}
            </p>
            <Link
              href={discussionHref(media.key)}
              onClick={() => {
                rememberMedia(media);
                close();
              }}
              className="mt-2 inline-flex items-center gap-1.5 self-start rounded-full border border-white/15 px-3 py-1 text-xs font-semibold text-white/75 hover:border-amber-400/60 hover:text-white"
            >
              💬 Discussion{posts ? <span className="text-amber-400">{posts}</span> : null}
            </Link>
          </div>
        </div>

        {!user ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <p className="text-white/70">Log in to add this to your Dex.</p>
            <Link
              href="/login"
              className="rounded-full bg-amber-400 px-6 py-2.5 font-bold text-black hover:bg-amber-300"
            >
              Log in
            </Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              {STATUSES.map((s) => (
                <button
                  key={s}
                  onClick={() => pickStatus(s)}
                  aria-pressed={status === s}
                  className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                    status === s
                      ? `${STATUS_STYLES[s].button} animate-pop`
                      : "border-white/10 text-white/70 hover:bg-white/5"
                  }`}
                >
                  {statusLabel(s, media.type)}
                </button>
              ))}
            </div>

            {!isMovie && (
              <label className="flex items-center justify-between gap-3 text-sm font-medium text-white/70">
                <span className="flex items-center gap-2">
                  <span className="first-letter:uppercase">{percent ? "Read" : media.type === "game" ? "Hours played" : `${UNIT_NAMES[media.type]} done`}</span>
                  {media.type === "book" && total && (
                    <button
                      type="button"
                      onClick={() => setInPercent((v) => !v)}
                      className="rounded-full border border-white/15 px-2 py-0.5 text-xs text-white/60 hover:bg-white/10"
                    >
                      {percent ? "use pages" : "use %"}
                    </button>
                  )}
                </span>
                <span className="flex items-center gap-2">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={percent ? 100 : limit}
                    value={percent ? Math.round((shownProgress / total) * 100) : shownProgress}
                    readOnly={allDone}
                    onChange={(e) => {
                      const n = Math.max(0, Math.floor(Number(e.target.value) || 0));
                      setProgress(percent ? Math.round((Math.min(n, 100) / 100) * total) : Math.min(n, limit));
                    }}
                    className="w-20 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-right text-base text-white outline-none focus:border-amber-400"
                  />
                  <span className="w-14 text-white/40">
                    {percent ? "%" : needsLength ? "of …" : total ? `of ${total}` : "of ?"}
                  </span>
                </span>
              </label>
            )}
            {!isMovie && !needsLength && !total && (
              <p className="-mt-3 text-xs text-white/40">
                {media.type === "game" ? (
                  <>Enter roughly how many hours you&apos;ve played (your platform usually shows it).</>
                ) : (
                  <>
                    Still running, so there&apos;s no official count. Enter how many{" "}
                    {UNIT_NAMES[media.type]} you&apos;ve {CATEGORY[media.type].did} (up to {limit.toLocaleString()}).
                  </>
                )}
              </p>
            )}

            <RatingPicker value={rating} onChange={setRating} />

            {error && <p className="text-sm text-red-300">{error}</p>}

            <div className="flex flex-col gap-2">
              {status && (
                <p className="text-center text-sm text-white/60">
                  Worth{" "}
                  <span className="font-black text-amber-400">
                    {needsLength ? "…" : <AnimatedNumber value={xp} />} XP
                  </span>
                </p>
              )}
              <button
                onClick={save}
                disabled={!status || busy || needsLength}
                className="rounded-full bg-amber-400 px-6 py-3 font-bold text-black transition hover:bg-amber-300 disabled:opacity-40"
              >
                {busy ? "Saving…" : entry ? "Save changes" : "Add to Dex"}
              </button>
              {entry && (
                <button
                  onClick={remove}
                  disabled={busy}
                  className="py-2 text-sm text-red-300/80 hover:text-red-300"
                >
                  Remove from Dex
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
