import { searchGamesOnServer } from "@/lib/games";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (query.length < 2) return Response.json({ results: [] });
  try {
    return Response.json(
      { results: await searchGamesOnServer(query) },
      // Let the CDN reuse answers for an hour so popular searches are instant.
      { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
    );
  } catch (err) {
    console.error("Game search failed:", err);
    return Response.json({ error: "Game search is unavailable" }, { status: 502 });
  }
}
