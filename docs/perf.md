# Performance: measurements and open ideas

Last sweep: PR #190 (merged 2026-11-27), done in two rounds. This file records how to measure and what is still open.

## How to measure
- **First, seed a real-sized library** (a few hundred titles; real ones are 230-740). The smoke account has one title, so it shows Trending instead of For you and hides the slow paths; sweeps before 2026-12-04 missed them for this reason, and it cost time again on 2026-12-31. Seed through the Supabase management API (`/v1/projects/<ref>/database/query`, proxy-authenticated in cloud sessions), and afterwards delete only the rows you added.
- `node scripts/perf.mjs --base <url> --runs 3 --out <file.json>` signs in as the smoke user (`SMOKE_EMAIL` / `SMOKE_PASSWORD`). It times these flows in a real browser, from the action until the content is visible:
  - Browse views and For you;
  - plain and connection searches;
  - a series page until its season faces show, switching season, opening an episode, and Cast by season;
  - the title and person popups;
  - /watching and /library.
- It also records every `/api`, document and RSC request with its timing.
- Use `--only browse,search,episode,popups` to keep a run short; a full run takes about 12 minutes. Run 1 counts as cold, runs 2 and up as warm.
- **Compare like with like.** A `*.vercel.app` preview link adds about 0.2 s to every request, even for edge-cached static files, compared with production. A PR preview against production is therefore not a fair comparison.
- For a fair test, deploy `main` as a preview too and time both previews back to back. Do the same if the owner is to judge by feel.
- A protected preview needs `PERF_SHARE=<_vercel_share token>`. The cloud environment may also need the host allowed.
- Local runs (`next start`) give relative numbers only, because the container is far from `bom1`.

## Result of #190 (warm medians, preview of main vs preview of PR)

| Flow | Before | After |
|---|---|---|
| Connection search | 0.66 s | 0.40 s |
| Connection search, first time ("tom hanks + meg ryan") | 11.5 s | 1.7 s |
| Series page until season faces, Breaking Bad | 4.8 s | 2.6 s |
| Series page until season faces, Game of Thrones | 4.9 s | 3.1 s |

These were unchanged: For you (on the smoke account's small library), switching season, opening an episode, Cast by season, the popups, Library and Watching.

## Result of the 2026-12-04 pass (big library)
Real libraries are 230-740 titles; the smoke account has one, so earlier sweeps never saw this. Measured with 680 titles seeded into the smoke account (removed after), phone viewport, CPU x4, local `next start` of `main` vs the branch:

| Flow | Before | After |
|---|---|---|
| Tap Library tab | 2.0-5.3 s, then the next tap often hung 30 s+ | 0.4-2.1 s |
| Tap Settings right after Library | 1.3-5.1 s | 1.0-1.1 s |

Causes fixed:
- Library rendered and hydrated every row at once. `LibraryList` now renders 40 rows, then adds 80 per idle slot (`useGrowing`).
- Every row asked for its IMDb score on mount: ~20 `/api/imdb` batches per Library open, tail 8 s, which also held up the next pages. `ImdbRate` now asks only when the badge is within 400 px of the screen.
- `watchedMonth` built a new date formatter per row (~0.25 s of phone CPU per open); one formatter, results kept per month.
- Settings (admin) waited on `listUsers` (auth admin API); the Users card now streams in behind Suspense.

For you on a refresh took 2-4 s on a big library, because every reload re-ranked with a new shuffle. Since the follow-up PR, the shuffle is kept 10 minutes (`lib/foryou-salt.ts`), so a refresh within that time is served from the ranking already held; a reshuffle (first visit after 10 minutes) still takes 2-4 s.
Library tab right after opening the app (follow-up PR): the tab bar prefetches each tab's loading screen, and Library's loading screen draws the real list from the rows the layout already holds. With the server held back 3 s, the list still showed 0.6-0.9 s after the tap on a 4x slowed CPU, about 0.2 s of that being the test tool's tap.

## Result of the 2026-12-31 pass (opening the app)
520 titles seeded, phone, CPU x4, 1.6 Mbps / 150 ms, local `next start` of `main` vs the branch, median of 3, from opening `/launch.html` until every poster on the first screen is there:

| Opening | Before | After |
|---|---|---|
| More than 10 minutes after the last visit | 5.4 s (titles 2.6 s) | 1.7 s (titles 1.6 s) |
| Within 10 minutes | 2.1 s | 1.6 s |
| First ever on a device (nothing held) | 8.1 s | 8.7 s (one run each; nothing changed here) |

Cause and fix: `docs/features/for-you.md` > Held lists.

## Open ideas (best payoff first)
1. **The double load on a hard refresh or a shared link to a title.**
   - `RestorePopup` (`components/Modal.tsx`) replays navigation on a hard load: `router.replace` to the page underneath, then a push to the popup.
   - That fetches `/title/<type>/<id>` again as RSC, about 1.2 s. It is most of why Cast by season takes about 4.5 s.
   - The season data no longer waits on it (`EpisodesWarm`, `lib/season-load.ts`). The duplicate fetch itself remains.
   - Idea: keep the replay, but make that RSC cheap. Render a light shell and stream the heavy sections behind Suspense, or cache the parts that do not depend on the user. Refresh and shared-link behaviour must stay the same.
2. **Timing on every request (`Server-Timing` headers or one log line).**
   - Today no response carries timing, so a slowdown is noticed by feel.
   - Add per-stage timing to the heavy routes and pages: `/api/browse` For you, `/api/search`, `/api/connect*`, `/api/who/find`, `/api/episode`, the title page.
   - Then `scripts/perf.mjs`, which already records `server-timing`, and `scripts/logs.mjs` show where the time goes.
3. **For you on a large library.** Measured with seeded libraries on 2026-12-04 and 2026-12-31 (above); the owner's own device was not.
   - Option A: fill a temporary account with a library the size of the owner's and time For you there.
   - Option B: rely on item 2 to read the owner's real refreshes.
   - The pipeline is in `lib/foryou.ts` (stage A seeds, stage B candidates, stage C details within a 1.2 s budget; ranking memoised 4 min).
4. **Switching season and opening an episode (0.6-0.8 s).**
   - Nearly all of it is TMDB on a cache miss.
   - Idea: prefetch the next season or episode on hover, focus or near-scroll, with the same cache keys as `lib/season-load.ts`. The spoiler line still applies server-side, so prefetching never shows anything early.
5. **Smaller items.**
   - `/api/who/find` stages now run concurrently but were not re-measured.
   - The 8 small `/api/imdb` calls on a title page (16-43 ms each) could be one batch, like `lib/batcher.ts`.
   - Each tab link prefetch is `_tree` plus a data request. That is Next's protocol for `prefetch={true}`, so leave it.
