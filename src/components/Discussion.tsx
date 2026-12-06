"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Avatar from "@/components/Avatar";
import LogSheet from "@/components/LogSheet";
import { getEntriesFor, statusLabel, STATUS_STYLES, type Entry } from "@/lib/entries";
import { timeAgo } from "@/lib/feed";
import {
  authorEntries,
  categoryLabel,
  createPost,
  deletePost,
  listPosts,
  mediaInfo,
  myLikes,
  setLike,
  type Post,
} from "@/lib/forum";
import { formatRating, ratingColor } from "@/lib/rating";
import type { MediaResult } from "@/lib/search";

const MAX = 2000;

function Composer({
  onPost,
  placeholder,
  autoFocus,
  compact,
}: {
  onPost: (body: string, spoiler: boolean) => Promise<void>;
  placeholder: string;
  autoFocus?: boolean;
  compact?: boolean;
}) {
  const [body, setBody] = useState("");
  const [spoiler, setSpoiler] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  // Grow with the text.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
  }, [body]);

  async function submit() {
    if (!body.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onPost(body, spoiler);
      setBody("");
      setSpoiler(false);
    } catch (err) {
      const msg = (err as { message?: string }).message ?? "";
      setError(msg.includes("Slow down") ? "Slow down a bit: 30 posts an hour at most." : "Couldn't post. Try again in a moment.");
    }
    setBusy(false);
  }

  return (
    <div className={`flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-3 transition focus-within:border-amber-400/60 focus-within:bg-white/[0.06] ${compact ? "" : "p-4"}`}>
      <textarea
        ref={box}
        value={body}
        autoFocus={autoFocus}
        maxLength={MAX}
        rows={compact ? 1 : 2}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === "Enter" && submit()}
        placeholder={placeholder}
        className="resize-none bg-transparent text-[15px] leading-relaxed outline-none placeholder:text-white/35"
      />
      {error && <p className="text-xs text-red-300">{error}</p>}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSpoiler((s) => !s)}
          aria-pressed={spoiler}
          className={`rounded-full border px-3 py-1 text-xs font-semibold ${
            spoiler ? "border-rose-400/60 bg-rose-400/15 text-rose-200" : "border-white/15 text-white/50 hover:text-white"
          }`}
        >
          {spoiler ? "⚠️ Spoiler" : "Mark spoiler"}
        </button>
        {body.length > MAX - 200 && <span className="text-xs text-white/40">{MAX - body.length}</span>}
        <button
          onClick={submit}
          disabled={!body.trim() || busy}
          className="ml-auto rounded-full bg-amber-400 px-5 py-1.5 text-sm font-bold text-black hover:bg-amber-300 disabled:opacity-40"
        >
          {busy ? "Posting…" : "Post"}
        </button>
      </div>
    </div>
  );
}

function Heart({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-[18px] w-[18px] ${filled ? "animate-pop" : ""}`} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.5 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.5 0 5.6 3.5 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2Z" />
    </svg>
  );
}

function PostView({
  post,
  replies,
  liked,
  likedSet,
  meId,
  logged,
  onLike,
  onDelete,
  onReply,
}: {
  post: Post;
  replies: Post[];
  liked: boolean;
  likedSet: Set<number>;
  meId: string | null;
  logged: Map<string, { rating: number | null; status: string }>;
  onLike: (p: Post) => void;
  onDelete: (p: Post) => void;
  onReply: (parent: Post, body: string, spoiler: boolean) => Promise<void>;
}) {
  const [replying, setReplying] = useState(false);
  return (
    <article className="animate-rise flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <PostBody post={post} liked={liked} meId={meId} logged={logged} onLike={onLike} onDelete={onDelete} onReply={meId ? () => setReplying((r) => !r) : undefined} />
      {(replies.length > 0 || replying) && (
        <div className="ml-3 flex flex-col gap-3 border-l border-white/10 pl-4">
          {replies.map((r) => (
            <PostBody key={r.id} post={r} liked={likedSet.has(r.id)} meId={meId} logged={logged} onLike={onLike} onDelete={onDelete} />
          ))}
          {replying && (
            <Composer
              compact
              autoFocus
              placeholder={`Reply to @${post.author?.username ?? "them"}…`}
              onPost={async (body, spoiler) => {
                await onReply(post, body, spoiler);
                setReplying(false);
              }}
            />
          )}
        </div>
      )}
    </article>
  );
}

function PostBody({
  post,
  liked,
  meId,
  logged,
  onLike,
  onDelete,
  onReply,
}: {
  post: Post;
  liked: boolean;
  meId: string | null;
  logged: Map<string, { rating: number | null; status: string }>;
  onLike: (p: Post) => void;
  onDelete: (p: Post) => void;
  onReply?: () => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const theirs = logged.get(post.user_id);
  const name = post.author?.username ?? "deleted";
  return (
    <div className="flex gap-3">
      <Link href={`/u/${name}`} className="shrink-0">
        <Avatar username={name} url={post.author?.avatar_url} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
          <Link href={`/u/${name}`} className="font-bold hover:underline">
            @{name}
          </Link>
          {theirs?.rating != null && (
            <span className={`rounded-full bg-white/[0.06] px-2 py-px text-xs font-bold ${ratingColor(theirs.rating)}`}>
              ★ {formatRating(theirs.rating)}
            </span>
          )}
          <span className="text-xs text-white/35">{timeAgo(post.created_at)}</span>
        </div>
        {post.spoiler && !revealed ? (
          <button
            onClick={() => setRevealed(true)}
            className="relative overflow-hidden rounded-xl border border-rose-400/25 bg-rose-400/[0.06] px-3 py-3 text-left"
          >
            <span aria-hidden className="block select-none whitespace-pre-wrap break-words text-[15px] blur-sm">
              {post.body}
            </span>
            <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-rose-100">
              ⚠️ Spoiler · tap to reveal
            </span>
          </button>
        ) : (
          <p className={`whitespace-pre-wrap break-words text-[15px] leading-relaxed text-white/90 ${revealed ? "animate-rise" : ""}`}>{post.body}</p>
        )}
        <div className="-ml-2 flex items-center gap-1 text-sm text-white/45">
          <button
            onClick={() => onLike(post)}
            disabled={!meId}
            aria-pressed={liked}
            aria-label={liked ? "Unlike" : "Like"}
            className={`flex items-center gap-1.5 rounded-full px-2 py-1 hover:bg-white/5 ${liked ? "text-rose-400" : "hover:text-rose-300"}`}
          >
            <Heart filled={liked} />
            {post.likes > 0 && <span className="tabular-nums">{post.likes}</span>}
          </button>
          {onReply && (
            <button onClick={onReply} className="rounded-full px-2 py-1 hover:bg-white/5 hover:text-white">
              Reply
            </button>
          )}
          {meId === post.user_id && (
            <button
              onClick={() => confirm("Delete this post?") && onDelete(post)}
              className="ml-auto rounded-full px-2 py-1 text-xs hover:bg-white/5 hover:text-red-300"
            >
              Delete
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Discussion({ params }: { params: Promise<{ key: string }> }) {
  const key = decodeURIComponent(use(params).key);
  const { user } = useAuth();
  const [media, setMedia] = useState<MediaResult | null | undefined>(undefined);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [liked, setLiked] = useState<Set<number>>(new Set());
  const [logged, setLogged] = useState(new Map<string, { rating: number | null; status: string }>());
  const [entry, setEntry] = useState<Entry | null>(null);
  const [sheet, setSheet] = useState(false);
  const [sort, setSort] = useState<"top" | "new">("top");
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const [info, list] = await Promise.all([mediaInfo(key), listPosts(key)]);
      setMedia(info);
      setPosts(list);
      const ids = list.map((p) => p.user_id);
      setLogged(await authorEntries(key, user ? [...ids, user.id] : ids));
      if (user) {
        setLiked(await myLikes(list.map((p) => p.id), user.id));
        setEntry((await getEntriesFor(user.id, [key]))[0] ?? null);
      }
    } catch {
      setFailed(true);
    }
  }, [key, user]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads data from Supabase
    load();
  }, [load]);

  const threads = useMemo(() => {
    const list = posts ?? [];
    const top = list.filter((p) => p.parent_id == null);
    const score = (p: Post) => p.likes * 3 + list.filter((r) => r.parent_id === p.id).length * 2;
    if (sort === "top") top.sort((a, b) => score(b) - score(a) || b.created_at.localeCompare(a.created_at));
    return top.map((p) => ({ post: p, replies: list.filter((r) => r.parent_id === p.id).sort((a, b) => a.created_at.localeCompare(b.created_at)) }));
  }, [posts, sort]);

  async function post(body: string, spoiler: boolean, parent: Post | null) {
    const created = await createPost(key, body, spoiler, parent?.id ?? null);
    setPosts((list) => [created, ...(list ?? [])]);
    if (user && entry) setLogged((m) => new Map(m).set(user.id, { rating: entry.rating, status: entry.status }));
  }

  async function toggleLike(p: Post) {
    if (!user) return;
    const on = !liked.has(p.id);
    setLiked((s) => {
      const next = new Set(s);
      if (on) next.add(p.id);
      else next.delete(p.id);
      return next;
    });
    setPosts((list) => list?.map((x) => (x.id === p.id ? { ...x, likes: x.likes + (on ? 1 : -1) } : x)) ?? null);
    try {
      await setLike(p.id, on, user.id);
    } catch {
      load();
    }
  }

  async function remove(p: Post) {
    setPosts((list) => list?.filter((x) => x.id !== p.id && x.parent_id !== p.id) ?? null);
    try {
      await deletePost(p.id);
    } catch {
      load();
    }
  }

  if (failed) return <p className="py-24 text-center text-white/50">Couldn&apos;t load this discussion. Try again in a moment.</p>;
  if (posts === null || media === undefined) {
    return (
      <div className="flex flex-col gap-4 py-8">
        <div className="skeleton h-28 rounded-2xl" />
        <div className="skeleton h-24 rounded-2xl" />
        <div className="skeleton h-24 rounded-2xl" />
      </div>
    );
  }

  const title = media?.title ?? "Discussion";
  return (
    <div className="flex flex-col gap-5 py-6">
      <header className="animate-rise flex gap-4">
        {media?.cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={media.cover} alt="" className="aspect-[2/3] w-24 shrink-0 rounded-xl object-cover shadow-lg shadow-black/50" />
        )}
        <div className="flex min-w-0 flex-col gap-1">
          {media && <p className="text-xs font-bold uppercase tracking-wide text-white/40">{categoryLabel(media)}</p>}
          <h1 className="text-2xl font-black leading-tight">{title}</h1>
          {media?.subtitle && <p className="truncate text-sm text-white/50">{media.subtitle}</p>}
          <p className="text-sm text-white/40">{[media?.year, media?.details].filter(Boolean).join(" · ")}</p>
          {media && user && (
            <button
              onClick={() => setSheet(true)}
              className={`mt-1 self-start rounded-full px-4 py-1.5 text-sm font-bold ${
                entry ? STATUS_STYLES[entry.status].button + " border" : "bg-amber-400 text-black hover:bg-amber-300"
              }`}
            >
              {entry ? `${statusLabel(entry.status, media.type)}${entry.rating != null ? ` · ★ ${formatRating(entry.rating)}` : ""}` : "+ Add to Dex"}
            </button>
          )}
        </div>
      </header>

      {user ? (
        <Composer placeholder={`What did you think of ${title}?`} onPost={(b, s) => post(b, s, null)} />
      ) : (
        <Link href="/login" className="rounded-2xl border border-dashed border-white/15 px-4 py-4 text-center text-sm text-white/60 hover:border-amber-400/60">
          <b className="text-amber-400">Log in</b> to join the discussion
        </Link>
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-black">
          {posts.length} {posts.length === 1 ? "post" : "posts"}
        </h2>
        <div className="flex rounded-full border border-white/10 p-0.5 text-sm">
          {(["top", "new"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSort(s)}
              className={`rounded-full px-3 py-1 font-semibold capitalize ${sort === s ? "bg-white text-black" : "text-white/60"}`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {threads.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/15 px-4 py-10 text-center text-white/50">
          No one&apos;s talking about {title} yet. Start it off.
        </p>
      ) : (
        threads.map(({ post: p, replies }) => (
          <PostView
            key={p.id}
            post={p}
            replies={replies}
            liked={liked.has(p.id)}
            likedSet={liked}
            meId={user?.id ?? null}
            logged={logged}
            onLike={toggleLike}
            onDelete={remove}
            onReply={(parent, body, spoiler) => post(body, spoiler, parent)}
          />
        ))
      )}

      {sheet && media && (
        <LogSheet
          media={media}
          entry={entry}
          onClose={() => setSheet(false)}
          onSaved={(e) => setEntry(e)}
          onDeleted={() => setEntry(null)}
        />
      )}
    </div>
  );
}
