// Visual novel search via VNDB (free, no key, allows browser requests).
// XP comes from VNDB's average play time, counted in hours.

import { normalizeGenres } from "@/lib/genres";
import type { MediaResult } from "@/lib/search";

type VndbVn = {
  id: string; // "v17"
  title: string;
  alttitle?: string | null;
  released?: string | null;
  length_minutes?: number | null; // average from players' votes
  length?: number | null; // 1 very short … 5 very long, when there are no votes
  image?: { url: string; sexual: number; violence: number } | null;
  tags?: { name: string; rating: number; spoiler: number; category: string }[];
};

// Rough hours for VNDB's length buckets, when nobody has timed it.
const LENGTH_HOURS: Record<number, number> = { 1: 1, 2: 6, 3: 20, 4: 40, 5: 60 };

// VNDB tags are very specific ("Time Travel", "Tsundere Heroine"); keep the
// ones that map onto the genres used everywhere else.
const TAG_GENRES: [RegExp, string][] = [
  [/romance|dating|heroine route/i, "Romance"],
  [/mystery|detective|whodunit/i, "Mystery"],
  [/horror|survival horror|gore/i, "Horror"],
  [/comedy|parody|slapstick/i, "Comedy"],
  [/drama|tragedy|tearjerker/i, "Drama"],
  [/science fiction|sci-fi|time travel|cyberpunk|space/i, "Sci-Fi"],
  [/fantasy|magic|isekai/i, "Fantasy"],
  [/slice of life|daily life/i, "Slice of Life"],
  [/psychological|mind ?break|unreliable narrator/i, "Psychological"],
  [/thriller|suspense|death game/i, "Thriller"],
  [/action|battle|fighting/i, "Action"],
  [/supernatural|ghost|youkai/i, "Supernatural"],
];

function genresFrom(tags: VndbVn["tags"] = []) {
  const out: string[] = [];
  for (const t of [...tags].filter((t) => t.category === "cont" && t.spoiler === 0).sort((a, b) => b.rating - a.rating)) {
    for (const [re, genre] of TAG_GENRES) if (re.test(t.name) && !out.includes(genre)) out.push(genre);
    if (out.length >= 5) break;
  }
  return normalizeGenres(out);
}

export function fromVndb(list: VndbVn[]): MediaResult[] {
  return list.map((v) => {
    const hours = v.length_minutes ? Math.max(1, Math.round(v.length_minutes / 60)) : v.length ? LENGTH_HOURS[v.length] : null;
    // Covers flagged as suggestive or graphic on VNDB aren't shown.
    const cover = v.image && v.image.sexual < 0.5 && v.image.violence < 1.5 ? v.image.url : null;
    return {
      key: `vndb:${v.id}`,
      type: "game" as const,
      title: v.title,
      subtitle: v.alttitle && v.alttitle !== v.title ? v.alttitle : null,
      year: v.released ? Number(v.released.slice(0, 4)) || null : null,
      cover,
      details: hours ? `Visual novel · ~${hours}h` : "Visual novel",
      totalUnits: hours,
      unitMinutes: 60,
      genres: genresFrom(v.tags),
    };
  });
}

export async function searchVNs(query: string) {
  const res = await fetch("https://api.vndb.org/kana/vn", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      // Only VNs with an all-ages release: Shuin is 13+.
      filters: ["and", ["search", "=", query], ["release", "=", ["minage", "<", 18]]],
      fields: "title,alttitle,released,length_minutes,length,image.url,image.sexual,image.violence,tags.name,tags.rating,tags.spoiler,tags.category",
      sort: "searchrank",
      results: 24,
    }),
  });
  if (!res.ok) throw new Error(`VNDB returned ${res.status}`);
  const json = await res.json();
  return fromVndb(json.results ?? []);
}
