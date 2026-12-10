# Shuin status

Formerly "Trackd". The GitHub repository and Vercel project still use the old name.

**Live app:** https://shuin.io (domain from Cloudflare, DNS-only CNAMEs to Vercel;
`www.shuin.io` redirects to it). The old https://trackd-two-wheat.vercel.app still works.
Every push to `main` goes live on Vercel within about a minute.

## What's built

- Accounts (sign up / log in) and profiles with usernames
- Categories: Anime, Manga (incl. manhwa/manhua), Movies, TV, Books, Games (video games + VNs).
- Search: anime + manga (AniList), movies + TV (TMDB), books (Open Library, Apple Books covers),
  games (IGDB with time-to-beat when IGDB_CLIENT_ID/IGDB_CLIENT_SECRET are set in Vercel, else Steam +
  Wikidata; VNDB for VNs).
  Japanese animation is kept out of Movies/TV so it only counts once, under Anime.
- Logging: Planning / Watching / Dropped / Completed, 0.0–10.0 rating, progress
- Dex: search, sort (recent, rating, title, XP, year), rating and genre filters,
  24 per page
- XP: 1 per minute spent + 50 for finishing
- Ranks: Bronze → Legend, overall and per category, with an emblem per tier
- Private accounts: Dex, stats, activity and XP history only for friends and group-mates (RLS)
- Profiles: display name, bio, profile photo (Supabase Storage `avatars` bucket),
  banner, top 4 favourites, top genres
- Genres: a rank per genre on the stats page, genre leaderboards, genre match on
  head-to-head. Older entries get genres filled in automatically (`/api/genres`).
- Long lists (Dex, leaderboards, favourites picker) are split into pages
- Password reset; show/hide password button
- Statistics (`/u/username/stats/all` or `/stats/<category>`): heatmap, streaks, XP per
  month, statuses, score distribution, genres, decades, highest rated, time sinks
- Shareable rank card (story-sized image, from the Ranks page)
- Friend groups with their own leaderboard and invite links (`/groups/...`)
- Friends: requests, public profiles (`/u/username`), friends and global (🌍 Everyone) leaderboards
  (this week / all time, per category), head-to-head (`/compare/username`)
- Activity feed on the home page
- Import from AniList, MyAnimeList, Letterboxd (by username from the public diary feed, or the
  full export), IMDb
- Discussions: a forum per title (`/media/<key>`), with replies, likes and spoiler tags
- Motion: tap feedback, sheet/dialog springs, page fades, staggered grids, XP toast
- Installable to a phone home screen

## Database setup

Each file in `supabase/migrations/` is pasted into Supabase → SQL Editor
→ Run, once, in order:

| File | Adds |
|---|---|
| 0001_profiles.sql | usernames |
| 0002_entries.sql | the Dex |
| 0003_xp.sql | XP and progress |
| 0004_friendships.sql | friends |
| 0005_leaderboard.sql | XP history, leaderboard, totals |
| 0006_activity.sql | activity feed |
| 0007_import.sql | importing |
| 0008_ratings_profiles.sql | removes music, 0.0–10.0 ratings, profile customisation |
| 0009_progress_caps.sql | limits on progress for ongoing series |
| 0010_categories_groups_stats.sql | manhwa + books, genres, groups, statistics |
| 0011_photos_genres.sql | profile photos, genre leaderboards |
| 0012_more_categories_forums.sql | per-title discussions (and short-lived extra categories) |
| 0013_final_categories.sql | final 6 categories (moves old rows), global leaderboard |
| 0014_private_profiles.sql | private accounts (friends and group-mates only) |
| 0015_invites.sql | personal invite links; joining through one adds the inviter as a friend |

## Settings outside the code

- **Vercel → Environment Variables:** `TMDB_READ_TOKEN` (movie/TV search)
- **Supabase → Authentication → URL Configuration:** Site URL is https://shuin.io; redirect
  URLs include both shuin.io and the old Vercel address
- **Supabase → Authentication → Email:** "Confirm email" off while testing

## If pages say "Loading…" forever

Supabase pauses free projects after about a week with no activity. Open the
project on supabase.com and click **Restore project**; nothing is lost.

## Next up

See `docs/fix-later.md`.
