// Covers at a size that stays sharp on phone screens (3x pixel density).
// Entries saved earlier keep their old, smaller cover URLs, so this upgrades
// them when shown rather than changing the database.
export function sharpCover(url: string | null | undefined): string | null {
  if (!url) return null;
  return (
    url
      // AniList: "/cover/small" (~100px) and "/cover/medium" (230px) → "/cover/large" (460px).
      .replace(/(s4\.anilist\.co\/file\/anilistcdn\/media\/(?:anime|manga)\/cover\/)(?:small|medium)\//, "$1large/")
      // TMDB: w92…w342 → w500.
      .replace(/(image\.tmdb\.org\/t\/p\/)w(?:92|154|185|342)\//, "$1w500/")
      // Open Library: medium/small → large.
      .replace(/(covers\.openlibrary\.org\/b\/id\/\d+)-[SM]\.jpg/, "$1-L.jpg")
  );
}
