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
let pending: Promise<string> | null = null; // one token request at a time

async function accessToken() {
  if (token && token.expires > Date.now() + 60_000) return token.value;
  pending ??= (async () => {
    try {
      const params = new URLSearchParams({ client_id: CLIENT_ID!, client_secret: CLIENT_SECRET!, grant_type: "client_credentials" });
      const res = await fetch(`https://id.twitch.tv/oauth2/token?${params}`, { method: "POST" });
      if (!res.ok) throw new Error(`Twitch token request returned ${res.status}`);
      const json = await res.json();
      token = { value: json.access_token, expires: Date.now() + json.expires_in * 1000 };
      return token.value;
    } finally {
      pending = null;
    }
  })();
  return pending;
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

const simplify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

// IGDB's text search ranks fan games and bootlegs as highly as the real
// thing, so results are re-ranked: exact title first, then by how many
// people have rated the game on IGDB.
function rank(games: IgdbGame[], query: string) {
  const q = simplify(query);
  const score = (g: IgdbGame) => {
    const name = simplify(g.name);
    // Fan projects tend to have no release date and no ratings.
    const unknown = !g.first_release_date && !g.total_rating_count ? -10 : 0;
    return (name === q ? 15 : 0) + (name.startsWith(q) ? 4 : 0) + unknown + Math.log10(1 + (g.total_rating_count ?? 0)) * 12;
  };
  return [...games].sort((a, b) => score(b) - score(a));
}

async function findGames(query: string, typeField: "game_type" | "category") {
  const q = clean(query);
  // "pokemon" should also match the accented "Pokémon" in titles.
  const accented = q.replace(/pokemon/gi, "pokémon");
  const nameMatch = accented === q ? `name ~ *"${q}"*` : `(name ~ *"${q}"* | name ~ *"${accented}"*)`;
  // Two lookups: IGDB's fuzzy search, and titles containing the words sorted
  // by popularity (so "pokemon" finds the main games, not just fan ones).
  const [searched, popular] = await Promise.all([
    igdb<IgdbGame[]>("games", `search "${q}"; fields ${FIELDS},${typeField}; where version_parent = null; limit 40;`),
    igdb<IgdbGame[]>("games", `fields ${FIELDS},${typeField}; where ${nameMatch} & version_parent = null & total_rating_count > 0; sort total_rating_count desc; limit 20;`).catch(
      () => [] as IgdbGame[],
    ),
  ]);
  const seen = new Set<number>();
  return [...searched, ...popular].filter((g) => !seen.has(g.id) && seen.add(g.id));
}

export async function searchIgdb(query: string): Promise<MediaResult[]> {
  let games: IgdbGame[];
  try {
    games = await findGames(query, "game_type");
  } catch {
    // Accounts on IGDB's older schema call it "category".
    games = await findGames(query, "category");
  }
  games = rank(games.filter((g) => KEEP_TYPES.has(typeOf(g))), query);
  if (!games.length) return [];

  const ttb = await igdb<TimeToBeat[]>(
    "game_time_to_beats",
    `fields game_id,hastily,normally,completely; where game_id = (${games.slice(0, 24).map((g) => g.id).join(",")}); limit 50;`,
  ).catch(() => [] as TimeToBeat[]);
  const hoursFor = new Map(
    ttb
      // Sandbox games ("Minecraft: ~420h") have no real end; 150h still
      // covers the longest RPGs.
      .map((t) => [t.game_id, Math.min(150, Math.round((t.normally ?? t.hastily ?? t.completely ?? 0) / 3600))] as const)
      .filter(([, h]) => h > 0),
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
