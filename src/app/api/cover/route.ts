// Re-serves a cover image from our own domain so the share card can draw it
// (browsers won't let a page export a canvas holding another site's image).
// Only image hosts the app actually uses are allowed.

const ALLOWED = [
  "anilist.co",
  "tmdb.org",
  "openlibrary.org",
  "archive.org", // Open Library covers redirect here
  "mzstatic.com", // Apple Books
  "igdb.com",
  "steamstatic.com",
  "vndb.org",
  "wikimedia.org",
  "wikipedia.org",
  "supabase.co", // profile photos
];
const MAX_BYTES = 8 * 1024 * 1024;

function allowed(url: URL) {
  return url.protocol === "https:" && ALLOWED.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`));
}

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("url");
  let url: URL;
  try {
    url = new URL(raw ?? "");
  } catch {
    return new Response("Bad url", { status: 400 });
  }
  // Follow redirects by hand so each hop is checked against the list.
  for (let hop = 0; hop < 4; hop++) {
    if (!allowed(url)) return new Response("Host not allowed", { status: 403 });
    let res: Response;
    try {
      res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(8000) });
    } catch {
      return new Response("Fetch failed", { status: 502 });
    }
    const next = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && next) {
      url = new URL(next, url);
      continue;
    }
    const type = res.headers.get("content-type") ?? "";
    // No SVG: it could carry script on our own domain.
    if (!res.ok || !/^image\/(jpeg|png|webp|gif|avif)/.test(type)) return new Response("Not an image", { status: 502 });
    const body = await res.arrayBuffer();
    if (body.byteLength > MAX_BYTES) return new Response("Too large", { status: 413 });
    return new Response(body, {
      headers: {
        "Content-Type": type,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'",
        "Cache-Control": "public, max-age=86400, s-maxage=604800, immutable",
      },
    });
  }
  return new Response("Too many redirects", { status: 502 });
}
