# Place card, quick Watched button, Continue cards

> Read before changing these. Pure logic: `src/lib/place-strip.ts` (`tests/unit/place-strip.test.ts`). Parts: `components/PlaceStrip.tsx`, `RowEpisode` in `components/LibraryList.tsx`, `rankUpNext` in `src/lib/upnext.ts`.

**One idea.** The saved place of a Watching series is its library progress (the episode BEFORE the one you are on). The episode to show and continue with is `continuePlace` (via `upNextPlace`). It is also the spoiler line (`docs/features/spoilers.md`): these surfaces show nothing past that episode and fetch nothing past it.

**Place card** (top of a series popup, above the mark-card; renders only while the series is Watching in the library, reactive to `LibProvider`, so it appears when you start watching).
- Grid row: tiny "Up next ▾" (opens the existing `PositionPicker` in `strip` mode: no Next button, no Whole series/season rows, episodes after the shown one are listed by number only) over "S3 E7 · Paper Trail" over "47 min · 22 of 36 watched"; right: gold "Watched ✓"; under it a 4px bar.
- "Watched ✓" = `useSavedPlace().next(place, null, { engage: false })`: ONE `setProgress` write, toast "S3 E7 marked watched" + Undo, no `revalidatePath`, no Watching-now bar. Picking another episode in the picker = `useSavedPlace().jump(p)`: one write, any direction, toast "Place set: S3 E5" + Undo.
- States (`placeCard`): `next` (out: button), `unaired` ("airs Fri 21 Oct", no button), `done` ("All caught up"; ended series also get "Mark series watched").
- The S/E headline needs only the saved place. Episode name, runtime and air date are fetched afterwards from `/api/who/season?tv&s&upto=<e>` (the route drops later episodes) and fail soft. The episode's own air date can turn a "next" into "unaired" when TMDB's latest-aired lags.

**Library rows.** `RowEpisode`: a small "S4 E16" chip on Watching / Partly watched series (from the row's own progress), a link that opens the title popup with that episode open and in view (`TitleLink ep` adds `?ep=S.E`, `Episodes` reads it once). It writes nothing. It replaced the gold "Watched ✓" row button (owner, 2026-11-16: too big, and stars must sit at the same x on every row, so the status slot has a fixed width).

**One-tap "Next ✓"** (`components/NextEp.tsx`): a Watching series row (beside the S/E chip) and a Watch next "out now" card (`Pick.next`, known up front, button "S3 E7 ✓"). ONE `setProgress` write, no `revalidatePath`. Optimistic (2026-11-30): the place (`setPlace`) and the toast with Undo change the moment the episode is known, then the write runs; a failed write puts the old place back and shows an error toast (`onFail` lets a caller undo its own state). The label says the episode it logs ("E8" or "S2 E8" plus an SVG check; one `.ep-log` class for rows and cards, same 26px height, mono 12px and radius as the S2 E7 chip, gold because it acts; 44px hit area from ::after). On a row the next episode is looked up (touch/hover/focus starts it, the tap reuses it) (`/api/who/season`, cut at that episode; rolls into the next season; an unaired episode only says so), so a long list costs nothing until used.

**Watch next.** A Watching series whose next episode is out (`nextOut`: needs season sizes and the newest aired episode) is a `continue` card "S3 E7 · out now" + Continue link, with the episode runtime ("47 min"). Without TMDB facts it stays "After S3 E6". New card kinds: add to `PickKind`, set `go` and optionally `cta` (the link word, default "Continue", e.g. a film "Resume"); `UpNext.tsx` renders any card with `go`.

## Summary rule (moved from CLAUDE.md)

- Place card (title popup of a Watching series, `components/PlaceStrip.tsx`), and the "S3 E7 · out now · Continue" Watch next card: pure logic in `src/lib/place-strip.ts` (unit tested); one write through `useSavedPlace` (`next` with `engage: false`, `jump`). Details: `docs/features/place-card.md` (read before changing this feature).
