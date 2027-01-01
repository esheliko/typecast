# Lessons

Read before planning any task. Each lesson came from a real mistake; the "why" says which. Kept short on purpose (at most 10 active, checked by `tests/unit/lessons.test.ts`). Propose a new one in your task's Retro, never edit this file in a task: the curator does (`process/improvement-log.md`).

## Active

- **L1 · Pitch UI additions in one line and get a yes before building.** Eshel's taste is minimal and space-saving: no extra strips, cards or icons where text styling already says it. Don't re-propose what was rejected. _Why:_ PR #212 (Now playing strip on Browse/Library) and PR #208 (icons on "known from" labels) were built, then rejected. (2026-12-05)
- **L2 · Show real phone and desktop screenshots before calling visual work ready.** Take them from a local build (`scripts/shot.mjs`, `--phone` for 390x844), before/after for a change. Never a mockup. _Why:_ PR #212's first picture was a mockup; the real screenshots then showed layout bugs. (2026-12-05)
- **L3 · Check environment access at thread start, not mid-task.** Read the hook's `SMOKE ENV:` line; if the task needs the database, run `node scripts/migrate.mjs --status` first. Missing access goes to Eshel in the first reply. _Why:_ access gaps surfaced halfway through tasks and cost a round trip. (2026-12-05)
- **L4 · Never say done or live before you verified it.** Merged is not live: live is the latest `Deploy` run or Vercel's production deployment. If the change sends or stores data, check there that the data arrived, not only that it was sent. Say what you checked. _Why:_ work was reported done before it was verified; the usage log (#230, #231) passed every test while entries sent on a page reload were lost, and only a look at the live data showed it (#233). (2026-12-05)
- **L5 · Report findings first, then fix.** In a review or investigation, send what you found as soon as you have it; fixes follow. _Why:_ Eshel wants to steer early instead of waiting for finished PRs. (2026-12-05)
- **L6 · A test that fails, then passes on a re-run, is a race to fix, not a pass.** Fix the cause before merging, and prove it with repeated runs of that one test before and after (`--repeat-each`), not one green run. _Why:_ the smoke test "popup: mark in the popup" was re-run to green on #219, #222 and #224, and needed three fixes (#220, #223, #225) before it held. (2026-12-31)

## Graduated to checks

A lesson that a test, lint or hook enforces moves here as one line: the check is the lesson now.

- Show what the app already holds before slower data arrives: rule `known-first`, guarded by `tests/smoke/early.spec.ts`. (2026-12-05)

## Check candidates

Lessons that could become cheap checks. Build one when its lesson is broken again.

- L1: PR template box "new screen element approved by Eshel (link)"; CI could flag a PR that adds a component without it.
- L2: a CI step that fails a PR touching `src/app` or `src/components` whose body has no image.
- L3: the session-start hook could also print whether the database is reachable, next to `SMOKE ENV:`.
- Log: count rejected PRs and pushes per PR from GitHub instead of self-reporting (`scripts/learning-stats.mjs`).
- No lesson yet: `shot.mjs` stops with a clear message when its port is taken or another build is running. Overlapping builds and servers cost a retry in #222 (unstyled pictures), #229 (pictures of the old build) and #236 (false typecheck failure).
- L6: CI flags a PR whose `verify` turned green only after a re-run of a failed job (the merge then needs a written reason in the PR).
