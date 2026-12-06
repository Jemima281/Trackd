// Games that aren't on Steam (Nintendo, most console exclusives), from
// Wikidata's search. Runs in the browser so the rate limit is per person, not
// per server. Results have no cover: Wikidata doesn't host box art.

import type { MediaResult } from "@/lib/search";

type WikidataHit = { id: string; label?: string; description?: string };

// Keep things described as games ("2017 action-adventure video game"); the
// description also gives the year.
const IS_GAME = /\bgame\b/i;
const NOT_A_GAME = /board game|card game|tabletop|game show|role-playing game system|series|franchise|character|soundtrack|engine|console/i;

export async function searchWikidataGames(query: string): Promise<MediaResult[]> {
  const params = new URLSearchParams({ action: "wbsearchentities", search: query, language: "en", type: "item", limit: "20", format: "json", origin: "*" });
  const res = await fetch(`https://www.wikidata.org/w/api.php?${params}`, {
    // Wikimedia asks apps to say who they are; browsers can't set User-Agent.
    headers: { "Api-User-Agent": "Shuin/1.0 (https://shuin.io)" },
  });
  if (!res.ok) throw new Error(`Wikidata returned ${res.status}`);
  const hits: WikidataHit[] = ((await res.json()).search ?? []).filter(
    (h: WikidataHit) => h.label && IS_GAME.test(h.description ?? "") && !NOT_A_GAME.test(h.description ?? ""),
  );
  // Most famous first: how many Wikipedias have an article on it (Breath of
  // the Wild: 63, Zelda's Adventure: 5).
  const fame = await wikipediaCounts(hits.map((h) => h.id)).catch(() => new Map<string, number>());
  return [...hits]
    .sort((a, b) => (fame.get(b.id) ?? 0) - (fame.get(a.id) ?? 0))
    .map((h) => ({
      key: `wikidata:${h.id}`,
      type: "game" as const,
      title: h.label!,
      subtitle: null,
      year: Number(h.description?.match(/\b(19[7-9]\d|20[0-4]\d)\b/)?.[1]) || null,
      cover: null,
      details: "Game",
      totalUnits: null,
      unitMinutes: 60,
      genres: [],
    }));
}

async function wikipediaCounts(ids: string[]) {
  const counts = new Map<string, number>();
  if (!ids.length) return counts;
  const params = new URLSearchParams({ action: "wbgetentities", ids: ids.slice(0, 50).join("|"), props: "sitelinks", format: "json", origin: "*" });
  const res = await fetch(`https://www.wikidata.org/w/api.php?${params}`, { headers: { "Api-User-Agent": "Shuin/1.0 (https://shuin.io)" } });
  const entities: Record<string, { sitelinks?: Record<string, unknown> }> = (await res.json()).entities ?? {};
  for (const [id, e] of Object.entries(entities)) counts.set(id, Object.keys(e.sitelinks ?? {}).filter((k) => k.endsWith("wiki")).length);
  return counts;
}
