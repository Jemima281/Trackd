// Discussions: one thread of posts (and one level of replies) per piece of
// media, keyed by the same media_key as entries ("anilist:21").

import type { Profile } from "@/components/AuthProvider";
import { CATEGORY, isMediaType } from "@/lib/categories";
import type { MediaResult } from "@/lib/search";
import { createClient } from "@/lib/supabase/client";

export type Post = {
  id: number;
  media_key: string;
  user_id: string;
  parent_id: number | null;
  body: string;
  spoiler: boolean;
  created_at: string;
  author: Pick<Profile, "id" | "username" | "display_name" | "avatar_url"> | null;
  likes: number;
};

const SELECT = "id, media_key, user_id, parent_id, body, spoiler, created_at, author:profiles!media_posts_user_id_fkey(id, username, display_name, avatar_url), likes:media_post_likes(count)";

type Row = Omit<Post, "likes"> & { likes: { count: number }[] };
const fromRow = (r: Row): Post => ({ ...r, likes: r.likes?.[0]?.count ?? 0 });

export const discussionHref = (key: string) => `/media/${encodeURIComponent(key)}`;

export async function listPosts(mediaKey: string) {
  const { data, error } = await createClient()
    .from("media_posts")
    .select(SELECT)
    .eq("media_key", mediaKey)
    .order("created_at", { ascending: false })
    .limit(400);
  if (error) throw error;
  return (data as unknown as Row[]).map(fromRow);
}

export async function createPost(mediaKey: string, body: string, spoiler: boolean, parentId: number | null) {
  const { data, error } = await createClient()
    .from("media_posts")
    .insert({ media_key: mediaKey, body: body.trim(), spoiler, parent_id: parentId })
    .select(SELECT)
    .single();
  if (error) throw error;
  return fromRow(data as unknown as Row);
}

export async function deletePost(id: number) {
  const { error } = await createClient().from("media_posts").delete().eq("id", id);
  if (error) throw error;
}

export async function setLike(postId: number, liked: boolean, userId: string) {
  const db = createClient().from("media_post_likes");
  const { error } = liked
    ? await db.insert({ post_id: postId })
    : await db.delete().eq("post_id", postId).eq("user_id", userId);
  if (error && error.code !== "23505") throw error; // already liked is fine
}

export async function myLikes(postIds: number[], userId: string) {
  if (!postIds.length) return new Set<number>();
  const { data, error } = await createClient()
    .from("media_post_likes")
    .select("post_id")
    .eq("user_id", userId)
    .in("post_id", postIds.slice(0, 400));
  if (error) throw error;
  return new Set((data as { post_id: number }[]).map((r) => r.post_id));
}

// How each poster logged this title, shown next to their name ("★ 9.2").
export async function authorEntries(mediaKey: string, userIds: string[]) {
  if (!userIds.length) return new Map<string, { rating: number | null; status: string }>();
  const { data, error } = await createClient()
    .from("entries")
    .select("user_id, rating, status")
    .eq("media_key", mediaKey)
    .in("user_id", [...new Set(userIds)].slice(0, 200));
  if (error) throw error;
  return new Map(
    (data as { user_id: string; rating: string | null; status: string }[]).map((r) => [
      r.user_id,
      { rating: r.rating == null ? null : Number(r.rating), status: r.status },
    ]),
  );
}

export async function postCounts(keys: string[]) {
  if (!keys.length) return new Map<string, number>();
  const { data, error } = await createClient().rpc("media_post_counts", { keys });
  if (error) throw error;
  return new Map((data as { media_key: string; posts: number }[]).map((r) => [r.media_key, Number(r.posts)]));
}

// What the discussion is about. Opening it from the app remembers the item;
// otherwise anyone's entry for it tells us the title and cover.
const MEMO = "shuin-media:";
export function rememberMedia(media: MediaResult) {
  try {
    sessionStorage.setItem(MEMO + media.key, JSON.stringify(media));
  } catch {}
}

export async function mediaInfo(key: string): Promise<MediaResult | null> {
  try {
    const saved = sessionStorage.getItem(MEMO + key);
    if (saved) return JSON.parse(saved);
  } catch {}
  const { data } = await createClient()
    .from("entries")
    .select("media_key, media_type, title, subtitle, year, cover, details, total_units, unit_minutes, genres")
    .eq("media_key", key)
    .limit(1)
    .maybeSingle();
  if (!data || !isMediaType(data.media_type)) return null;
  return {
    key: data.media_key,
    type: data.media_type,
    title: data.title,
    subtitle: data.subtitle,
    year: data.year,
    cover: data.cover,
    details: data.details,
    totalUnits: data.unit_minutes == null ? undefined : data.total_units,
    unitMinutes: data.unit_minutes ?? undefined,
    genres: data.genres ?? [],
  };
}

export const categoryLabel = (m: MediaResult) => `${CATEGORY[m.type].icon} ${CATEGORY[m.type].label}`;
