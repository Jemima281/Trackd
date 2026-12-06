// A Letterboxd member's recent diary, from their public RSS feed. Works with
// just a username (Letterboxd's full export is desktop-only). The feed carries
// TMDB ids, so films match exactly.

export type LetterboxdFilm = {
  tmdb: number;
  title: string;
  year: number | null;
  rating: number | null; // 0.5–5 stars
  date: string | null; // watched date, YYYY-MM-DD
};

const tag = (item: string, name: string) =>
  item.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1]?.trim() ?? null;

const unescape = (s: string) =>
  s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").replace(/&#039;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");

export function parseLetterboxdRss(xml: string): LetterboxdFilm[] {
  const films = new Map<number, LetterboxdFilm>();
  for (const item of xml.split("<item>").slice(1)) {
    const tmdb = Number(tag(item, "tmdb:movieId"));
    const title = tag(item, "letterboxd:filmTitle");
    if (!tmdb || !title) continue; // lists and other non-film items
    const rating = Number(tag(item, "letterboxd:memberRating")) || null;
    const date = tag(item, "letterboxd:watchedDate");
    // The feed is newest first: keep the latest log of a rewatched film,
    // but take a rating from an older log if the latest has none.
    const existing = films.get(tmdb);
    if (existing) {
      if (existing.rating == null && rating != null) existing.rating = rating;
      continue;
    }
    films.set(tmdb, { tmdb, title: unescape(title), year: Number(tag(item, "letterboxd:filmYear")) || null, rating, date: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null });
  }
  return [...films.values()];
}

export async function GET(request: Request) {
  const user = new URL(request.url).searchParams.get("user")?.trim().replace(/^@/, "").toLowerCase() ?? "";
  if (!/^[a-z0-9_]{2,15}$/.test(user)) {
    return Response.json({ error: "That doesn't look like a Letterboxd username." }, { status: 400 });
  }
  try {
    const res = await fetch(`https://letterboxd.com/${user}/rss/`, { headers: { "User-Agent": "Shuin/1.0 (https://shuin.io)" } });
    if (res.status === 404) return Response.json({ error: `No Letterboxd user called ${user}.` }, { status: 404 });
    if (!res.ok) throw new Error(`Letterboxd returned ${res.status}`);
    const films = parseLetterboxdRss(await res.text());
    return Response.json({ films }, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch (err) {
    console.error("Letterboxd feed failed:", err);
    return Response.json({ error: "Couldn't reach Letterboxd. Try again in a minute." }, { status: 502 });
  }
}
