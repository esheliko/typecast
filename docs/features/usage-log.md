# Usage log

Why: Eshel asked for it (2027-01-01) so that problems in real use (a good search result nobody notices, a slow screen, an error) can be found without having to be reported.

- **Who:** every account, new ones included (Eshel, 2027-01-01; it was the owner's only for the first hours). A line at the bottom of Settings tells everyone what is recorded: keep it true when you change what is logged.
- **When:** events wait in the browser's memory and go out in one beacon when the app is left (hidden or closed). Nothing is sent while it is in use, and nothing when there is nothing new. So one small server call each time the app is left.
- **Where:** table `usage_log` (migration 0016), one row per send, written by `usage_log_add` with the service-role key. RLS on, no policies: no signed-in user can read it. Kept 90 days and at most 5000 rows, and removed with the account.

| Event | Holds |
|---|---|
| `open` | how the app started: server answer, first paint, loaded (ms), installed app or browser, screen size |
| `page` | the path opened (titles and people too). `ms`: from the tap until no grey placeholder is on the screen; `pics`: until the pictures on it are in; `gave`: left (or 30 s passed) before it was ready |
| `scroll` | 3 or more screens scrolled between two taps, or back and forth: screens (`n`), changes of direction, seconds, and what ended it (link, button, field, back, left). Never what was tapped. Only the person's own scrolling, not the app's jumps |
| `search` | the text, ms until results, up to 12 results as shown (section, link, name) and how many, taps (place in the list, after how long; `i: -1` is a button such as a quick mark), how long it was up, how it ended |
| `slow` / `fail` | a request to our own server over 2.5 s, or answered 400+: path only, never its query. A slow background prefetch counts too |
| `error` | script errors, and the error screen with its reference |

- A search is written when it is over: text changed, cleared, box gone, app left. Results seen under 1.5 s and not tapped were only typing and are skipped. The list is read from the page (`useSearchLog`), so changing the search layout needs no change here as long as results stay links under an `h2`. Both boxes are covered: the main one and Who's that? (`where: "who"`).
- **Read it:** `node scripts/usage.mjs` (`--problems`, `--searches`, `--user <start of email>`, `--days 30`, `--json`). It is private and the repo is public: never paste its output into a commit, PR, issue or doc.
- `USAGE_LOG=off` (Vercel environment variable, next deploy) stops it. `USAGE_LOG=test` (CI, smoke) makes the browser side run for everyone and stores nothing.
- CPU: blocked from level "low" on (`cpu-level.ts`), and the browser then does not try.
- The service worker (`public/sw.js`) routes `/api/usage` straight to the network: a send made while a page is replaced (a reload) is otherwise dropped on its way through the worker (0 of 6 arrived on production, 2027-01-01; 6 of 6 without the worker). Leaving or closing the app was never affected. Playwright cannot see such a send, so check it in the server log (`USAGE_LOG=test` prints one line per send).
- Limits: in Safari, which has no such routes, a reload may still lose its batch. If the phone kills the app without hiding it first, that visit is lost. A failure of the whole app layout is not logged (the server's own log has it: `scripts/logs.mjs`).

- Reading `scroll`: a long scroll down a Browse list is often just browsing; many turns, or a long scroll inside a title, is someone looking for a spot. Skeletons must use `.sk-b` or `.sk`, or `ms` comes too early (`screen-state.ts`).

Code: `src/lib/usage.ts` (pure, unit tested), `screen-state.ts`, `usage-client.ts`, `useSearchLog.ts`, `usage-server.ts`, `components/UsageLog.tsx`, `api/usage`. Smoke: `tests/smoke/usage.spec.ts`.
