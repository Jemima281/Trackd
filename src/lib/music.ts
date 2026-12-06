// Album search, run on our server (Deezer's API doesn't allow browser calls).
// Deezer ranks by popularity and matches artists as well as titles; if it's
// unreachable we fall back to the iTunes Search API. XP comes from the
// album's tracks: each track is worth its average length in minutes.

import { normalizeGenres } from "@/lib/genres";
import type { MediaResult } from "@/lib/search";

type DeezerAlbum = {
  id: number;
  title: string;
  cover_xl?: string;
  cover_big?: string;
  nb_tracks?: number;
  record_type?: string; // "album" | "ep" | "single" | "compile"
  genre_id?: number;
  artist?: { name: string };
};

type ITunesAlbum = {
  collectionId: number;
  collectionName: string;
  artistName: string;
  artworkUrl100?: string;
  releaseDate?: string;
  trackCount?: number;
  primaryGenreName?: string;
};

// Deezer's genre ids (search results only carry the id).
const DEEZER_GENRES: Record<number, string> = {
  132: "Pop", 116: "Hip-Hop", 152: "Rock", 113: "Dance", 165: "R&B", 85: "Alternative",
  106: "Electronic", 466: "Folk", 144: "Reggae", 129: "Jazz", 98: "Classical", 173: "Soundtrack",
  464: "Metal", 169: "Soul", 2: "African", 16: "Asian", 153: "Blues", 75: "Brazilian",
  81: "Indian", 95: "Kids", 197: "Latin", 84: "Country",
};

const RECORD_TYPES: Record<string, string> = { album: "Album", ep: "EP", compile: "Compilation" };

// Catalogues list the same album several times (explicit, clean, deluxe…).
function dedupe(results: MediaResult[]) {
  const seen = new Set<string>();
  return results.filter((r) => {
    const id = `${r.title.toLowerCase().replace(/\s*[([].*?(deluxe|explicit|edition|remaster).*?[)\]]/g, "")}|${r.subtitle?.toLowerCase()}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

export function fromDeezer(albums: DeezerAlbum[]): MediaResult[] {
  return dedupe(
    albums
      .filter((a) => a.record_type !== "single")
      .map((a) => ({
        key: `deezer:${a.id}`,
        type: "music" as const,
        title: a.title,
        subtitle: a.artist?.name ?? null,
        year: null,
        cover: a.cover_xl ?? a.cover_big ?? null,
        details: [RECORD_TYPES[a.record_type ?? "album"] ?? "Album", a.nb_tracks ? `${a.nb_tracks} tracks` : null].filter(Boolean).join(" · "),
        totalUnits: a.nb_tracks || null,
        // Track length comes from the album lookup (see /api/details).
        unitMinutes: undefined,
        genres: normalizeGenres([a.genre_id ? DEEZER_GENRES[a.genre_id] : null]),
      })),
  );
}

export function fromITunes(albums: ITunesAlbum[]): MediaResult[] {
  return dedupe(
    albums
      .filter((a) => !a.collectionName.endsWith(" - Single"))
      .map((a) => ({
        key: `itunes:${a.collectionId}`,
        type: "music" as const,
        title: a.collectionName.replace(/ - EP$/, ""),
        subtitle: a.artistName,
        year: a.releaseDate ? new Date(a.releaseDate).getUTCFullYear() : null,
        cover: a.artworkUrl100?.replace("100x100bb", "600x600bb") ?? null,
        details: [a.collectionName.endsWith(" - EP") ? "EP" : "Album", a.trackCount ? `${a.trackCount} tracks` : null].filter(Boolean).join(" · "),
        totalUnits: a.trackCount || null,
        unitMinutes: undefined,
        genres: normalizeGenres([a.primaryGenreName]),
      })),
  );
}

async function searchDeezer(query: string) {
  const res = await fetch(`https://api.deezer.com/search/album?limit=40&q=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error(`Deezer returned ${res.status}`);
  const json = await res.json();
  // Deezer reports some failures (e.g. quota) as 200 with an error body.
  if (json.error) throw new Error(`Deezer error: ${JSON.stringify(json.error)}`);
  return fromDeezer(json.data ?? []);
}

async function searchITunes(query: string) {
  const res = await fetch(`https://itunes.apple.com/search?media=music&entity=album&limit=40&term=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error(`iTunes returned ${res.status}`);
  return fromITunes((await res.json()).results ?? []);
}

export async function searchMusicOnServer(query: string) {
  try {
    return (await searchDeezer(query)).slice(0, 24);
  } catch (err) {
    console.error("Deezer search failed, falling back to iTunes:", err);
    return (await searchITunes(query)).slice(0, 24);
  }
}

// Track count and average track length, for XP.
export async function albumLength(source: "deezer" | "itunes", id: string) {
  if (source === "deezer") {
    const res = await fetch(`https://api.deezer.com/album/${id}`);
    const album = await res.json();
    if (!res.ok || album.error) throw new Error(`Deezer album ${id} failed`);
    const tracks = album.nb_tracks || null;
    return { totalUnits: tracks, unitMinutes: tracks && album.duration ? Math.round((album.duration / 60 / tracks) * 10) / 10 : 3.5 };
  }
  const res = await fetch(`https://itunes.apple.com/lookup?entity=song&id=${id}`);
  const songs = ((await res.json()).results ?? []).filter((r: { wrapperType: string }) => r.wrapperType === "track");
  const ms = songs.reduce((sum: number, s: { trackTimeMillis?: number }) => sum + (s.trackTimeMillis ?? 0), 0);
  return { totalUnits: songs.length || null, unitMinutes: songs.length && ms ? Math.round((ms / 60000 / songs.length) * 10) / 10 : 3.5 };
}
