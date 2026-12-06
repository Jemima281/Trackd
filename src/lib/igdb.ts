// Video games from IGDB (Twitch's game database): every platform, proper
// portrait covers, and "time to beat" for XP. Runs on our server with the
// app's Twitch credentials (IGDB_CLIENT_ID / IGDB_CLIENT_SECRET in Vercel).

import { normalizeGenres } from "@/lib/genres";
import type { MediaResult } from "@/lib/search";

const CLIENT_ID = process.env.IGDB_CLIENT_ID;
const CLIENT_SECRET = process.env.IGDB_CLIENT_SECRET;

export const igdbConfigured = () => Boolean(CLIENT_ID && CLIENT_SECRET);

// Twitch app tokens last about two months; keep one per server instance.
let token: { value: string; expires: number } | null = null;

async function accessToken() {
  if (token && token.expires > Date.now() + 60_000) return token.value;
  const params = new URLSearchParams({ client_id: CLIENT_ID!, client_secret: CLIENT_SECRET!, grant_type: "client_credentials" });
  const res = await fetch(`https://id.twitch.tv/oauth2/token?${params}`, { method: "POST" });
  if (!res.ok) throw new Error(`Twitch token request returned ${res.status}`);
  const json = await res.json();
  token = { value: json.access_token, expires: Date.now() + json.expires_in * 1000 };
  return token.value;
}

async function igdb<T>(endpoint: string, query: string, retry = true): Promise<T> {
  const res = await fetch(`https://api.igdb.com/v4/${endpoint}`, {
    method: "POST",
    headers: { "Client-ID": CLIENT_ID!, Authorization: `Bearer ${await accessToken()}`, Accept: "application/json" },
    body: query,
  });
  if (res.status === 401 && retry) {
    token = null; // expired or revoked: get a new one once
    return igdb(endpoint, query, false);
  }
  if (!res.ok) throw new Error(`IGDB ${endpoint} returned ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

type IgdbGame = {
  id: number;
  name: string;
  first_release_date?: number; // unix seconds
  cover?: { image_id: string };
  genres?: { name: string }[];
  platforms?: { abbreviation?: string; name?: string }[];
  total_rating_count?: number;
  game_type?: number | { id: number };
  category?: number; // older name for game_type
};

type TimeToBeat = { game_id: number; hastily?: number; normally?: number; completely?: number };

// IGDB's game types: keep full games and their remakes/remasters/ports, not
// DLC, bundles, mods, episodes, seasons, updates or packs.
const KEEP_TYPES = new Set([0, 2, 4, 8, 9, 10, 11]); // main, expansion, standalone, remake, remaster, expanded, port

const typeOf = (g: IgdbGame) => (typeof g.game_type === "object" ? g.game_type.id : (g.game_type ?? g.category ?? 0));

// The quoted search can't contain quotes or semicolons.
const clean = (q: string) => q.replace(/["\;]/g, " ").trim().slice(0, 80);

const FIELDS = "name,first_release_date,cover.image_id,genres.name,platforms.abbreviation,platforms.name,total_rating_count";

export async function searchIgdb(query: string): Promise<MediaResult[]> {
  let games: IgdbGame[];
  try {
    games = await igdb<IgdbGame[]>("games", `search "${clean(query)}"; fields ${FIELDS},game_type; where version_parent = null; limit 40;`);
  } catch {
    // Accounts on IGDB's older schema call it "category".
    games = await igdb<IgdbGame[]>("games", `search "${clean(query)}"; fields ${FIELDS},category; where version_parent = null; limit 40;`);
  }
  games = games.filter((g) => KEEP_TYPES.has(typeOf(g)));
  if (!games.length) return [];

  const ttb = await igdb<TimeToBeat[]>(
    "game_time_to_beats",
    `fields game_id,hastily,normally,completely; where game_id = (${games.map((g) => g.id).join(",")}); limit 50;`,
  ).catch(() => [] as TimeToBeat[]);
  const hoursFor = new Map(
    ttb.map((t) => [t.game_id, Math.max(1, Math.round((t.normally ?? t.hastily ?? t.completely ?? 0) / 3600))] as const).filter(([, h]) => h > 0),
  );

  return games.slice(0, 24).map((g) => {
    const hours = hoursFor.get(g.id) ?? null;
    const platforms = [...new Set((g.platforms ?? []).map((p) => p.abbreviation || p.name).filter(Boolean))].slice(0, 3).join(", ");
    return {
      key: `igdb:${g.id}`,
      type: "game" as const,
      title: g.name,
      subtitle: null,
      year: g.first_release_date ? new Date(g.first_release_date * 1000).getUTCFullYear() : null,
      cover: g.cover?.image_id ? `https://images.igdb.com/igdb/image/upload/t_cover_big_2x/${g.cover.image_id}.jpg` : null,
      details: [platforms || "Game", hours ? `~${hours}h to beat` : null].filter(Boolean).join(" · "),
      totalUnits: hours,
      unitMinutes: 60,
      genres: normalizeGenres((g.genres ?? []).map((x) => x.name)),
    };
  });
}
