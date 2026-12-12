# Server CPU budget

Why: on 2026-11-29 Vercel paused the whole project. The Hobby plan's monthly "Fluid Active CPU" allowance (4 h, shared by every project on the account) was used up. Vercel support lifted the pause once. This feature makes sure it does not happen again, with as little cost to the app as possible.

## Where the CPU went (measured 2026-11-29)

A local production build, `scripts/perf.mjs --runs 2` (browse, search, episodes, popups), with each request's CPU recorded (the process CPU split across the requests in flight). There were 356 requests and 27.7 s of CPU. **55% was background work the user never asked for:**

| What | CPU | Calls | Why |
|---|---|---|---|
| `/api/glimpse/infos` | 16% | 40 | "About" buttons loaded their panel after 0.6 s on screen |
| `/api/imdb` | 15% | 53 | IMDb badges, asked again on every app open |
| RSC `/library` + `/setup` | 16% | 96 | the tab bar prefetched every tab (a full server render) on every page load |
| `/api/franchise/many` | 8% | 36 | franchise rows for every poster on screen |

Real cost on Vercel is higher per request (cold instances, colder JIT), but the shares hold.

## What changed

1. **Less background work, same screens.**
   - The tab bar prefetches a tab only when a pointer or finger reaches for it (`Tabs.tsx`).
   - IMDb scores are kept in the browser for 5 days, a missing score for 1 day, and season scores for 1 day (`local-cache.ts`).
   - Franchise groups are kept in the browser for 3 days.
   - An "About" button preloads only after 1.5 s on screen, so not when you scroll past it.
   - Glimpse answers are NOT kept longer: they follow the spoiler line and marks.
2. **A CPU meter.** `src/lib/cpu-budget.ts` counts each server instance's own process CPU, start-up included. At most once a minute it adds that to `cpu_usage` (migration 0014, one RPC `cpu_usage_add`, service-role key only), from the proxy (`waitUntil`) and from `supabaseServer()` (`after`). The answer is today's total and the total for Vercel's usage window: since the cycle day (`CPU_BUDGET_CYCLE_DAY`, 1-28, the start date of the period on Vercel's Usage page; migration 0015 adds `p_since`), or a rolling 30 days when it is unset.
3. **Levels** (pure, `src/lib/cpu-level.ts`, unit tested), against `CPU_BUDGET_MIN` (default 60 min until 2026-12-29, then back to 150 of the account's 240; see "2026-12-12" below):

| Level | When | What stops |
|---|---|---|
| ok | below 60% | nothing |
| lean | 60%, or one day above 1/15 of the budget | background work: tab prefetch, About look-ahead, IMDb badges (`/api/imdb` 429) |
| low | 80%, or one day above 1/8 | also About panels, franchise rows, nudges, appearances (`/api/glimpse*`, `/api/franchise*`, `/api/nudges`, `/api/appearances` 429) |
| stop | 100%, or one day above 1/4 | every page shows `public/resting.html` (429, one retry after 30 min). `/login`, `/offline`, the calendar feed (`/cal/...`) and server actions (marks, ratings, progress: a POST with `Next-Action`) still work. |

The proxy enforces it, and sets the `tc_budget` cookie so the browser skips background calls without asking. The screens behind the blocked routes already fail soft. Levels come back by themselves when the window resets on the cycle day (or as days roll out of the 30-day window), and a runaway day's stop ends at midnight UTC.

4. **Runaway guard.** The proxy answers 429 to more than 600 API requests a minute from one user (per instance). A real session stays far below; a runaway loop goes far above.
5. **Manual switch.** `CPU_BUDGET_FORCE=lean|low|stop` (or `ok` to ignore the meter) as a Vercel environment variable overrides the level from the next deploy on.
6. **Visibility.** The admin sees "Server CPU: X min today, Y of Z min since <cycle start>" (or "in the last 30 days") at the bottom of the Users section in Settings.

7. **Then photos cost less** (`src/lib/then-server.ts`, 2026-12-05). The answer for one face is kept 7 days in Next's data cache (shared by every instance). Each picture is hashed from its smallest copy (`hashUrl`: TMDB w92, Fandom 96 px wide), its hash kept 30 days in the data cache (successes only), and a picture whose `content-length` is over 3 MB is never downloaded.

## Rules

- Never add a request that runs on page load or on scroll without asking whether it is worth its CPU. Prefer intent (pointer, focus, tap) or a browser-kept answer.
- Only on Vercel (`VERCEL` set): CI, local builds and smoke runs never report CPU and are never rate-limited (the smoke suite runs many tests at once as one user). `CPU_BUDGET_FORCE` works everywhere, for testing.
- Fails soft: no service key, no table or no answer means level "ok". The meter must never take the app down.
- Calibrate: compare the Settings line with Vercel's Usage page now and then. If Vercel shows more, lower `CPU_BUDGET_MIN` (a Vercel environment variable; it takes effect on the next deploy).

## 2026-12-12: the 75% warning

Vercel emailed "75% of Fluid Active CPU used" while the meter showed ~14 min. Cause: Vercel counts a rolling 30 days, and 2026-11-12..28 (before the meter existed, before PR #215's savings) still sat in that window: 16k to 22k function calls a day then, against 150 to 1,400 a day since 11-29 (`GET api.vercel.com/v2/usage?type=requests`, the only per-day usage endpoint Hobby allows; observability queries and `/v1/usage` need Pro). Current use is ~1 to 2 min a day, so the count falls each day as an old day leaves the window. Meanwhile the default budget is 60 so a runaway day stops at 15 min (it was 37.5). Raise it back to 150 on or after 2026-12-29. Lesson: the meter only knows what it measured; check Vercel's own window before trusting it.
