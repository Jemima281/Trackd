// Searches the free public media databases straight from the browser.
// Every source is normalised into the same MediaResult shape.

import { aniListQuery, aniListToMedia, MEDIA_FIELDS, type AniListMedia } from "@/lib/anilist";
import { searchBooks } from "@/lib/books";
import { searchVNs } from "@/lib/vn";
import { searchWikidataGames } from "@/lib/wikidataGames";

import type { MediaType } from "@/lib/categories";
export { MEDIA_TYPES, type MediaType } from "@/lib/categories";

export type MediaResult = {
  key: string; // unique across sources, e.g. "anilist:21"
  type: MediaType;
  title: string;
  subtitle: string | null; // alternate title
  year: number | null;
  cover: string | null;
  details: string | null; // e.g. "TV · 24 episodes"
  // Length, used for XP. Undefined means "not looked up yet" (see /api/details);
  // null means the source doesn't know (e.g. an ongoing manga).
  totalUnits?: number | null; // episodes, chapters, pages, or 1 for a movie
  unitMinutes?: number | null; // average minutes per episode/chapter/page
  genres?: string[];
};

// AniList returns nothing at all if countryOfOrigin is sent as null, so the
// country filter is only part of the query when there's a country to filter by.
function searchQuery(withCountry: boolean) {
  return `
query ($search: String, $type: MediaType${withCountry ? ", $country: CountryCode" : ""}) {
  Page(perPage: 30) {
    media(search: $search, type: $type,${withCountry ? " countryOfOrigin: $country," : ""} isAdult: false, sort: [SEARCH_MATCH, POPULARITY_DESC]) {
      ${MEDIA_FIELDS}
    }
  }
}`;
}

// Anime and manga (with manhwa and manhua) come from AniList.
async function searchAniList(query: string, kind: "anime" | "manga") {
  const variables: Record<string, string> = { search: query, type: kind === "anime" ? "ANIME" : "MANGA" };
  // A search can't wait a minute for the rate limit; fail fast and let the page retry.
  const data = await aniListQuery<{ Page: { media: AniListMedia[] } }>(
    searchQuery(false),
    variables,
    { attempts: 2, maxWaitSeconds: 5 },
  );
  return data.Page.media.map((m) => aniListToMedia(m, kind)).slice(0, 24);
}

// Movies and TV go through our own /api/tmdb route; see src/lib/tmdb.ts.
async function searchMoviesAndTv(query: string, type: "movie" | "tv") {
  const res = await fetch(`/api/tmdb?type=${type}&q=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error(`Movie/TV search returned ${res.status}`);
  const json: { results: MediaResult[] } = await res.json();
  return json.results;
}

// Games: video games through /api/games (IGDB, or Steam + Wikidata without
// IGDB credentials) and visual novels straight from VNDB, merged. A VN that's also on Steam shows once, as the VN
// (VNDB knows how long it takes).
async function searchGames(query: string) {
  const vnsPending = searchVNs(query).catch(() => [] as MediaResult[]);
  const server: { source?: string; results: MediaResult[] } = await fetch(`/api/games?q=${encodeURIComponent(query)}`)
    .then((r) => (r.ok ? r.json() : { results: [] }))
    .catch(() => ({ results: [] }));
  const steam = server.results;
  // IGDB already covers every platform; Wikidata only fills Steam's gaps.
  const [wiki, vns] = await Promise.all([
    server.source === "igdb" ? ([] as MediaResult[]) : searchWikidataGames(query).catch(() => [] as MediaResult[]),
    vnsPending,
  ]);
  const simplify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "");
  // Steam first (it has covers); Wikidata fills in what Steam doesn't sell.
  const onSteam = new Set(steam.map((g) => simplify(g.title)));
  const games = [...steam, ...wiki.filter((g) => !onSteam.has(simplify(g.title)))];
  const vnTitles = new Set(vns.map((v) => simplify(v.title)));
  const merged = [...games.filter((g) => !vnTitles.has(simplify(g.title))), ...vns];
  // An exact title match goes first ("minecraft" → Minecraft before Minecraft
  // Dungeons); otherwise each source's own relevance order is kept.
  const q = simplify(query);
  return merged.sort((a, b) => Number(simplify(b.title) === q) - Number(simplify(a.title) === q)).slice(0, 24);
}

export async function searchMedia(type: MediaType, query: string): Promise<MediaResult[]> {
  switch (type) {
    case "anime":
    case "manga":
      return searchAniList(query, type);
    case "movie":
    case "tv":
      return searchMoviesAndTv(query, type);
    case "book":
      return searchBooks(query);
    case "game":
      return searchGames(query);
  }
}
