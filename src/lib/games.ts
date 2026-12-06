// Video game search on Steam, run on our server (no browser access). Steam's
// store search needs no key and has proper portrait covers. Games that aren't
// on Steam come from Wikidata in the browser (see wikidataGames.ts). XP is
// hours played.

import { normalizeGenres } from "@/lib/genres";
import { igdbConfigured, searchIgdb } from "@/lib/igdb";
import type { MediaResult } from "@/lib/search";

type SteamItem = { type: string; id: number; name: string; metascore?: string };

// Store extras that aren't games.
const NOT_A_GAME = /soundtrack|\bost\b|\bbgm\b|\bdlc\b|season pass|costume|\bpack\b|bundle|artbook|art book|\bdemo\b|upgrade|wallpaper|\bskin|pre-?order|bonus content|digital deluxe/i;

const STEAM_ART = "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps";

// The portrait cover, or the wide header art for things that have none
// (DLC, some older games).
async function steamCover(id: number) {
  const portrait = `${STEAM_ART}/${id}/library_600x900.jpg`;
  try {
    const res = await fetch(portrait, { method: "HEAD", signal: AbortSignal.timeout(2500) });
    if (res.ok) return portrait;
  } catch {}
  return `${STEAM_ART}/${id}/header.jpg`;
}

async function searchSteam(query: string): Promise<MediaResult[]> {
  const res = await fetch(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(query)}&l=english&cc=US`);
  if (!res.ok) throw new Error(`Steam returned ${res.status}`);
  const items: SteamItem[] = ((await res.json()).items ?? []).filter((i: SteamItem) => i.type === "app" && !NOT_A_GAME.test(i.name));
  const covers = await Promise.all(items.map((i) => steamCover(i.id)));
  return items
    .map((i, n) => ({
      key: `steam:${i.id}`,
      type: "game" as const,
      title: i.name.replace(/[®™]/g, ""),
      subtitle: null,
      year: null,
      cover: covers[n],
      details: i.metascore ? `Game · Metacritic ${i.metascore}` : "Game",
      totalUnits: null,
      unitMinutes: 60,
      genres: [],
    }));
}

// IGDB when the app has Twitch credentials (every platform, covers, time to
// beat); Steam otherwise, or if IGDB is down.
export async function searchGamesOnServer(
  query: string,
): Promise<{ source: "igdb" | "steam"; igdb: string; results: MediaResult[] }> {
  // `igdb` says why Steam was used (never any secret), to make setup checkable.
  let igdb = igdbConfigured() ? "ok" : "not configured (IGDB_CLIENT_ID / IGDB_CLIENT_SECRET missing)";
  if (igdbConfigured()) {
    try {
      return { source: "igdb", igdb, results: await searchIgdb(query) };
    } catch (err) {
      console.error("IGDB search failed, falling back to Steam:", err);
      const message = err instanceof Error ? err.message : String(err);
      igdb = /token request returned (\d+)/.test(message)
        ? `Twitch rejected the credentials (${message.match(/returned (\d+)/)![1]}): check the Client ID and secret`
        : `IGDB error: ${message.replace(/Bearer \S+/g, "").slice(0, 120)}`;
    }
  }
  return { source: "steam", igdb, results: (await searchSteam(query)).slice(0, 24) };
}

// Year and genres for a Steam game (search results don't include them).
export async function steamDetails(id: string) {
  const res = await fetch(`https://store.steampowered.com/api/appdetails?appids=${id}&filters=basic,genres,release_date`);
  const data = (await res.json())?.[id]?.data;
  if (!data) return { year: null, genres: [] as string[] };
  const year = Number(String(data.release_date?.date ?? "").match(/\d{4}/)?.[0]) || null;
  return {
    year,
    genres: normalizeGenres((data.genres ?? []).map((g: { description: string }) => g.description).filter((g: string) => !/indie|early access|free to play|massively/i.test(g))),
  };
}
