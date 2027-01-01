# Improvement log

Are we getting better? One row per finished task, written by the curator (never by the task itself, so parallel PRs don't collide on this file). Checked by `tests/unit/lessons.test.ts`.

## How the loop runs
1. **Task start:** every session reads `LESSONS.md` (CLAUDE.md rule `learn`; the session-start hook prints it).
2. **Task end:** the final reply and the PR body carry a Retro: `Went wrong:` / `Cost time:` / `Lesson:` (one, or `none`) / `Used:` L-numbers applied (+) or broken (−).
3. **Daily retro (21:00 IST, project coordinator), one sitting, nothing to do after each thread:**
   - **Find what is missing from the repo, not from memory:** the task PRs merged since the last row below (`git log origin/main`; curation PRs get no row). None: skip the curation.
   - **Curate:** add a row per task; turn a proposed lesson into an L-line in `LESSONS.md` only if it is new, specific and would have changed what a session did; merge near-duplicates; a lesson broken twice moves up to "Check candidates" with a cheap check named; a lesson that is now enforced moves to "Graduated". One small docs PR, and confirm it merged: an unmerged one reaches no session.
   - **Post in the project chat:** three short lines on the work, the work process and this improvement process itself, from the new rows. Say what to stop doing, not only what to add.
4. **Monthly prune (first daily retro of the month):** drop lessons no row has cited for 30 days unless they guard a one-off disaster; keep at most 10 active; review this loop's own cost against what it caught, in one line under "Prunes".

## Columns
- **Rework:** rounds where delivered work had to change because of our own mistake or a misread ask (new scope is not rework).
- **Rejected:** PRs closed unmerged, or built work thrown away.
- **Avoidable asks:** questions to Eshel whose answer was already in memory, the repo or an earlier message. Needed decisions are not counted.
- **Lessons:** L-numbers used (+) or broken (−), and `new: …` for a proposal.

| Date | Task | Rework | Rejected | Avoidable asks | Lessons |
|---|---|---|---|---|---|
| 2026-12-05 | Full app review (#207-#213) | 1 | 2 | n/k | new: L1, L2, L5 |
| 2026-12-05 | Auto-deploy, process clean-up (#214) | 0 | 0 | 1 (merge on green) | n/k (before the loop) |
| 2026-12-05 | CPU guard safe on free Vercel (#215) | 0 | 0 | 1 (merge on green) | n/k (before the loop) |
| 2026-12-05 | New episode badge, smoke-test PRs (#216) | 0 | 0 | 0 | n/k (before the loop) |
| 2026-12-05 | Show detail sooner + rule (#217, #218) | 0 | 0 | 0 | n/k; graduated: known first |
| 2026-12-05 | Learning mechanism (#219, #220) | 1 | 0 | 0 | L4+; new: L6 |
| 2026-12-11 | Open cast row aligned (#222, outside the project) | 0 | 0 | n/k | L1+ L2+; new: no build while `shot.mjs` runs (not added: one-off) |
| 2026-12-12 | Vercel CPU warning (#223) | 0 | 0 | 0 | new: check Vercel's own window (kept in `cpu-budget.md`) |
| 2026-12-15 | Skill trial (#224, outside the project) | 1 | 0 | n/k | new: give skill runs a test account (kept in the skills' guide) |
| 2026-12-18 | Search on the start screen (#225) | 0 | 0 | 0 | L2+ L3+ L4+; new: measure stand-in pages (not added: one page), wait for a control (into L6's fix) |
| 2026-12-19 | Codespaces dev server (#226) | 0 | 0 | 0 | L4+ |
| 2026-12-31 | Opening speed (#227) | 0 | 0 | 0 | L3+ L4+ L5+; new: real-sized library (kept in `docs/perf.md`) |
| 2027-01-01 | Best search match first, weaker matches shown (#229, #232) | 0 | 0 | 1 (one-word yes asked again) | L1+ L2+ L3+ L4+ L5+ |
| 2027-01-01 | Usage log (#230, #231, #233) | 1 (entries lost on reload) | 0 | 0 | L1+ L2+ L3+ L4+ L6+; new: check the data arrived (into L4) |
| 2027-01-01 | Finding your place, logging waits and scrolling (#234, #235) | 0 | 0 | 1 (one-word yes asked again) | L2+ L3+ L4+ L5+ L6+ |
| 2027-01-01 | Menu focus ring (#236) | 0 | 0 | 0 | L2+ L3+ L4+ |

## Prunes
- **2027-01-01:** nothing dropped; L1 to L6 were each cited in the last 30 days. Cost: reading `LESSONS.md` at every start, and three docs PRs in a month (#219, #228, this one). Caught: lost usage log entries, by L4's live check (#233). Built work rejected: 2 PRs on 2026-12-05, none since. Weak spot: curation itself, which lapsed for 26 days and then lagged, so it is now part of the daily retro.
