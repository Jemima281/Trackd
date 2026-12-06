"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { useAuth, type Profile } from "@/components/AuthProvider";
import DexBrowser from "@/components/DexBrowser";
import LoadError, { describeError } from "@/components/LoadError";
import MediaCard from "@/components/MediaCard";
import ProfileHeader from "@/components/ProfileHeader";
import RankOverview from "@/components/RankOverview";
import { entryToMedia, listEntries, type Entry } from "@/lib/entries";
import { genreCounts } from "@/lib/genres";
import { shownName } from "@/lib/profile";
import { getStats, type XpByType } from "@/lib/stats";
import {
  acceptRequest,
  getProfileByUsername,
  listConnections,
  removeConnection,
  sendRequest,
  type Relation,
} from "@/lib/friends";

type Loaded =
  | { profile: Profile; entries: Entry[]; byType: XpByType }
  | "missing"
  | { error: string }
  | null;

// Anyone's public profile: rank, category ranks and their Dex.
export default function UserProfile({ params }: { params: Promise<{ username: string }> }) {
  const { username } = use(params);
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState<Loaded>(null);
  const [relation, setRelation] = useState<Relation | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const profile = await getProfileByUsername(decodeURIComponent(username));
        if (!profile) return !cancelled && setData("missing");
        const [entries, stats] = await Promise.all([
          listEntries(profile.id),
          getStats(profile.id),
        ]);
        if (!cancelled) setData({ profile, entries, byType: stats.byType });
      } catch (err) {
        if (!cancelled) setData({ error: describeError(err) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [username]);

  const profileId = data && typeof data === "object" && "profile" in data ? data.profile.id : null;

  const loadRelation = useCallback(async () => {
    if (!user || !profileId || user.id === profileId) return;
    const connections = await listConnections(user.id);
    setRelation(connections.find((c) => c.profile.id === profileId)?.relation ?? null);
  }, [user, profileId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads data from Supabase
    loadRelation().catch(() => {});
  }, [loadRelation]);

  async function act(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
      await loadRelation();
    } catch {
      alert("Something went wrong. Try again in a moment.");
    }
    setBusy(false);
  }

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: `@${username} on Shuin`, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Share sheet dismissed — nothing to do.
    }
  }

  if (data === null || authLoading) {
    return <p className="py-24 text-center text-white/50">Loading profile…</p>;
  }
  if (data === "missing") {
    return (
      <div className="flex flex-col items-center gap-4 py-24 text-center">
        <h1 className="text-3xl font-black">No one called @{decodeURIComponent(username)}</h1>
        <Link href="/friends" className="text-amber-400 hover:underline">
          Find people
        </Link>
      </div>
    );
  }
  if ("error" in data) {
    return <LoadError what="this profile" detail={data.error} />;
  }

  const { profile, entries, byType } = data;
  const byKey = new Map(entries.map((e) => [e.media_key, e]));
  const favorites = profile.favorites.map((k) => byKey.get(k)).filter((e): e is Entry => !!e);
  const topGenres = genreCounts(entries.filter((e) => e.status !== "planning")).slice(0, 3);
  const isMe = user?.id === profile.id;
  const pill =
    "rounded-full px-5 py-2 text-sm font-bold transition disabled:opacity-50";

  const actions = (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {isMe ? (
        <Link href="/profile" className={`${pill} border border-white/15 text-white/70 hover:bg-white/10`}>
          Account settings
        </Link>
      ) : !user ? (
        <Link href="/login" className={`${pill} bg-amber-400 text-black hover:bg-amber-300`}>
          Log in to add friend
        </Link>
      ) : relation === "friends" ? (
        <>
          <span className={`${pill} border border-emerald-400/40 text-emerald-400`}>Friends ✓</span>
          <Link
            href={`/compare/${profile.username}`}
            className={`${pill} bg-amber-400 text-black hover:bg-amber-300`}
          >
            ⚔️ Compare
          </Link>
        </>
      ) : relation === "sent" ? (
        <button
          disabled={busy}
          onClick={() => act(() => removeConnection(profile.id, user.id))}
          className={`${pill} border border-white/15 text-white/70 hover:bg-white/10`}
        >
          Requested · Cancel
        </button>
      ) : relation === "received" ? (
        <button
          disabled={busy}
          onClick={() => act(() => acceptRequest(profile.id, user.id))}
          className={`${pill} bg-amber-400 text-black hover:bg-amber-300`}
        >
          Accept friend request
        </button>
      ) : (
        <button
          disabled={busy}
          onClick={() => act(() => sendRequest(profile.id))}
          className={`${pill} bg-amber-400 text-black hover:bg-amber-300`}
        >
          Add friend
        </button>
      )}
      <button
        onClick={share}
        className={`${pill} border border-white/15 text-white/70 hover:bg-white/10`}
      >
        {copied ? "Link copied!" : "Share"}
      </button>
    </div>
  );

  // A private account you can't see into: friends (and group-mates) get its
  // entries back from the database; everyone else gets nothing.
  const locked = profile.is_private && !isMe && entries.length === 0 && relation !== "friends";
  if (locked) {
    return (
      <div className="flex flex-col gap-8 py-8">
        <ProfileHeader profile={profile}>{actions}</ProfileHeader>
        <section className="flex animate-rise flex-col items-center gap-3 rounded-3xl border border-white/10 bg-white/[0.03] px-6 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/[0.06]">
            <svg viewBox="0 0 24 24" className="h-7 w-7 text-white/70" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="5" y="11" width="14" height="9.5" rx="2.2" />
              <path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3" />
            </svg>
          </span>
          <h2 className="text-xl font-black">This account is private</h2>
          <p className="max-w-xs text-sm text-white/55">
            {relation === "sent"
              ? `Your request is waiting. Once @${profile.username} accepts, you'll see their Dex, ranks and stats.`
              : `Add @${profile.username} as a friend to see their Dex, ranks and stats.`}
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 py-8">
      <ProfileHeader profile={profile}>{actions}</ProfileHeader>

      {topGenres.length > 0 && (
        <div className="-mt-4 flex flex-wrap justify-center gap-2">
          {topGenres.map((g) => (
            <span key={g.genre} className="rounded-full border border-white/15 px-3 py-1 text-xs text-white/70">
              {g.genre}
            </span>
          ))}
        </div>
      )}

      {favorites.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-black">Favourites</h2>
          <div className="grid grid-cols-4 gap-2">
            {favorites.map((e, i) => (
              <MediaCard key={e.id} index={i} item={entryToMedia(e)} entry={e} />
            ))}
          </div>
        </section>
      )}

      <RankOverview byType={byType} username={profile.username} title="Rank" />

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-black">{isMe ? "Your Dex" : `${shownName(profile)}'s Dex`}</h2>
        <DexBrowser
          entries={entries}
          empty={<p className="py-16 text-center text-white/50">Nothing logged yet.</p>}
        />
      </section>
    </div>
  );
}
