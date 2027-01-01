# Process changelog

Every change to a rule, instruction, hook, CI or deploy mechanism gets an entry here (newest first) with an expected effect and a review-by date, so a change is judged by what happened, not by feel. Format and workflow: `.claude/skills/process/SKILL.md`. Checked by `tests/unit/process-changelog.test.ts`.

## 2027-01-01 · — · Lessons are curated inside the daily retro, from the merged PRs
What: `process/improvement-log.md` merges "curate after each thread" into the 21:00 IST daily retro; the work list is the PRs merged since the last row, and the curation PR must be confirmed merged.
Why: curation after every thread depended on someone remembering; it lapsed for 26 days (#228), then lagged again.
Expected effect: no merged task is missing a row for more than a day; at most one curation PR a day.
Review by: 2027-01-15
Status: pending

## 2026-12-05 · — · Learning loop: LESSONS.md, task retros, improvement log
What: curated `LESSONS.md` (max 10, each with why + date) printed by the session-start hook; rule `learn` (read it first, end every task with a Retro, also in the PR template); `process/improvement-log.md` with the curation loop and one row per task; `tests/unit/lessons.test.ts` keeps both in shape; old `process/lessons.md` renamed `process/history.md`.
Why: owner decision: mistakes must reach every session, not one session's memory, and we must see whether we improve.
Expected effect: no lesson broken twice without a check being built; rejected PRs and rework per task fall (baseline 2026-12-05: 2 rejected, 1 rework); every merged PR from 2026-12-06 has a Retro section.
Review by: 2026-12-19
Status: pending

## 2026-12-05 · — · Standing rule "known first", with a smoke guard
What: new rule in `process/rules.json` (CLAUDE.md block, session and prompt hooks), a PR-template checkbox, and `tests/smoke/early.spec.ts`, which holds the server back and checks Browse's search box, the title popup's marks, Stats, Now playing and a loading season.
Why: owner decision after PR #217: show and enable everything already known before slower data arrives, impeccably, in every future change.
Expected effect: no new screen ships with a blank skeleton where the app already holds the data; the five current cases never regress (CI fails if they do).
Review by: 2026-12-19
Status: pending

## 2026-12-05 · — · Auto-deploy after green verify; Deploy Manager, automation board and project kit retired
What: `deploy.yml` + `scripts/deploy.mjs` (migrate, deploy if a site file changed since live, skip at 90 of Hobby's 100 deploys per 24 h, 3-hourly catch-up) replace the 848-line Deploy Manager and its 5-minute cron; `automation.yml`, `docs/project-kit`, the chain-of-command rule and issue #1/#2/#169 boards removed; migration 0015 re-applies 0008.
Why: owner decision: Claude threads may edit process directly; the batching cost more than the deploy limit it protected (busiest day: 9 deploys).
Expected effect: a merged PR is live within ~5 min of its `main` CI going green; no scheduled job runs more than 8 times a day; the New episode badge saves.
Review by: 2026-12-19
Status: pending

## 2026-11-20 · #172 · Cutover: the Claude-session watcher is retired, DEPLOYING.md trimmed
What: heartbeat deleted, manager session archived, `scripts/manager-watch.mjs` and its test deleted; DEPLOYING.md rewritten to the current model (83 lines, was 190) with history moved to `process/history.md`.
Why: owner decision: zero idle cost; the automation job and the board replace the watcher and its pushes.
Expected effect: no Claude session wakes while the project is idle; sessions read a short DEPLOYING.md; red main, red-in-production, stuck PRs, token failures and a stalled automation are visible on the board within 30 min.
Review by: 2026-11-27
Status: pending

## 2026-11-20 · #171 · Board: Statistics tab and "?" help; duties describe only how things work now
What: statistics moved to their own tab; the explanation panels (how a change ships, alerts, process, duties) live under a "?" and describe only the current model; the duties list no longer carries a "replaces" field.
Why: owner request: statistics must not sit under Queue, and explanations should only describe how things work now.
Expected effect: the Queue tab shows only the queue; the owner finds statistics and explanations without scrolling; no panel mentions the old way.
Review by: 2026-12-04
Status: pending

## 2026-11-20 · #170 · Board panels for the automation data
What: the deploy board gets an Alerts card, a "what the manager used to do" table, a Statistics card and a freshness banner, all from the `automation-data` issue (additive edit of the dashboard artifact).
Why: the owner wants everything the manager stops doing readable on the board, plus statistics on demand.
Expected effect: the owner can see current alerts, duty status and statistics on the board without asking a session; the freshness banner turns red if the automation stops.
Review by: 2026-12-04
Status: pending

## 2026-11-20 · #168 · Automation board data (alerts, duties, statistics) written by Actions
What: `scripts/automation.mjs` + `.github/workflows/automation.yml` write alerts, the list of what the manager session used to do (with replacement and status) and statistics into one issue the deploy board reads; no model, no tokens.
Why: the owner wants to see on the board everything the manager does and stops doing, and statistics on demand, with zero idle cost.
Expected effect: the board shows current alerts and duty status within 30 min of any change; the Actions job stays green; the manager session can be retired after a shadow period without losing visibility.
Review by: 2026-12-04
Status: pending

## 2026-11-20 · #167 · `/process` skill and this changelog
What: project skill `.claude/skills/process/SKILL.md` (on-demand process session: read the request queue, propose one batch, apply after approval in one PR) and this changelog with a format check.
Why: the owner needs one easy way to keep revising rules without a live manager; changes need an expected effect and a review date.
Expected effect: process changes arrive as one batched PR per session, each with an expected effect and review date; no process session left running afterwards.
Review by: 2026-12-04
Status: pending

## 2026-11-20 · #166 · Process requests go through an issue queue
What: feature sessions file a `process: ...` issue (label `process-request`, issue form) instead of messaging the Deploy Manager; chain-of-command rule rewritten in `rules.json`.
Why: the manager session re-bills its whole context on every wake; nothing should have to stay awake to receive requests.
Expected effect: no process requests sent to the manager session; at least one request arrives as an issue within 2 weeks.
Review by: 2026-12-04
Status: pending

## 2026-11-20 · #165 · Fix clock-dependent watcher test that turned main red
What: scaled (test) watcher runs no longer align REARM to the even-hour :46 UTC slot.
Why: #163's alignment made a unit test fail when started 5-10 min before a slot (main red 04:40 IST).
Expected effect: none (housekeeping)
Review by: n/a
Status: n/a

## 2026-11-20 · #164 · Rules have one source (`process/rules.json`)
What: `npm run rules:build` generates the standing-rule blocks in CLAUDE.md and the two hook text files; lint fails on drift or when the always-loaded text exceeds `budget.alwaysLoadedTokens` (5100).
Why: rules lived in four places ("edit all three together") and nothing limited their size.
Expected effect: a rule change edits one file; no rule drift between CLAUDE.md and the hooks; always-loaded rule text stays at or under budget.
Review by: 2026-12-04
Status: pending
