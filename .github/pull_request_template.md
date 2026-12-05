## What and why
<!-- One change per PR. What changed, and why. -->

## Checks
- [ ] `npm run lint && npm run typecheck && npm test` pass locally
- [ ] `npm run build` run if I touched `next.config.ts`, `proxy.ts`, `public/sw.js`, route/page exports or layouts
- [ ] Smoke step / unit test added for new pages or pure logic
- [ ] Known first: anything the app already holds shows (and works) before slower data arrives, with no layout jump; case added to `tests/smoke/early.spec.ts`, or why not

## Retro
<!-- Rule `learn` (CLAUDE.md). One short line each; the curator copies these into process/improvement-log.md. -->
Went wrong:
Cost time:
Lesson: <!-- one proposal, or none -->
Used: <!-- L-numbers from LESSONS.md that applied (+) or were broken (-) -->

## Merge rule
Squash-merge only when `verify` is green on this PR's latest commit. Once `verify` passes on `main` it deploys automatically; do not deploy by hand. Keep the `Claude-Session:` trailer if one was used.
