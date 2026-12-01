import Link from "next/link";
import { headers } from "next/headers";
import { guessCountry, looksUnchosen } from "@/lib/geo-country";
import { cache, Fragment, Suspense } from "react";
import { notFound } from "next/navigation";
import { AwardChips, AwardsSection } from "@/components/Awards";
import CastFilter, { MoreRows } from "@/components/CastFilter";
import { castHead } from "@/lib/cast-head";
import JumpNav from "@/components/JumpNav";
import { CreditRow, CrewRow } from "@/components/CreditRow";
import { CastFaceScope } from "@/components/CastFaces";
import { hiddenOf, markLine } from "@/lib/spoiler-line";
import Episodes from "@/components/Episodes";
import Appearances, { EpisodeJump } from "@/components/Appearances";
import { Avatar } from "@/components/ui";
import { ImdbRate } from "@/components/ImdbRate";
import { releaseFor } from "@/lib/release-dates";
import { todayFor } from "@/lib/today";
import { epCode, epsLabel, fmtDate, isRunning, plural, untilLabel, yearSpan } from "@/lib/episodes";
import YearSpan from "@/components/YearSpan";
import DetailOrder from "@/components/DetailOrder";
import { NoteSlot } from "@/components/NoteBox";
import { FilmResumeLine } from "@/components/ResumeSheet";
import NewEpPill from "@/components/NewEp";
import { newEpDetail } from "@/lib/new-episode";
import StatusControls from "@/components/StatusControls";
import SeasonCast from "@/components/SeasonCast";
import RelatedButton from "@/components/cast/RelatedButton";
import { GlimpseButton } from "@/components/Glimpse";
import { titleSpec } from "@/lib/glimpse";
import { LinkedRows, RelatedRows } from "@/components/cast/CreditList";
import { FromProvider, PersonLink } from "@/components/Modal";
import { Where } from "@/components/Where";
import { WatchButton } from "@/components/Watching";
import PlaceStrip from "@/components/PlaceStrip";
import { fillCrew, missingCrew } from "@/lib/crew-fill";
import { extraCast } from "@/lib/cast-sources";
import { bylineLabel, DETAIL_IDS, DETAIL_LABEL, detailLabel, isCrewId, MAIN_CAST, type CrewBy, type CrewId, type DetailId } from "@/lib/details";
import { enrich } from "@/lib/enrich";
import { isWatchingSeries } from "@/lib/spoiler-mask";
import { img, typeLabel } from "@/lib/img";
import { getLibrary, getLibraryItem, getProfile } from "@/lib/library";
import TitleFranchise from "@/components/cast/TitleFranchise";
import { getFranchise, getTitle, TmdbError } from "@/lib/tmdb";
import type { EnrichedMember, Item, LibItem, MediaType, Title } from "@/lib/types";

export type TitleParams = Promise<{ type: string; id: string }>;

export async function loadTitle(p: TitleParams) {
  const { type, id } = await p;
  if ((type !== "movie" && type !== "tv") || !/^\d+$/.test(id)) notFound();
  // Start the database reads now, beside the TMDB call, instead of after it (both are cached per request, so TitleView reuses them).
  getProfile().catch(() => {}); getLibraryItem(`${type}:${id}`).catch(() => {});
  try { return await getTitle(type as MediaType, +id); }
  catch (e) { if (e instanceof TmdbError && e.status === 404) notFound(); throw e; }
}

/** Enriched cast, computed once per request even though both cast sections ask for it. */
const castOf = cache((t: Title, lib: LibItem[]) => enrich(t.people, lib, t.key));

/** Sections whose job names only repeat the section label ("Director", "Creator", "Editor"…). Writers, producers and the rest keep theirs. */
const SAME_AS_LABEL = new Set<CrewId>(["director", "cinematography", "composer", "editor"]);

/** Consecutive crew details share one card; each category is a small label beside its people, not a header of its own. */
function CrewSection({ ids, t }: { ids: CrewId[]; t: Title }) {
  const groups = ids.filter((id) => t.crewBy[id].length);
  if (!groups.length) return null;
  return (
    <>
      <h2>Crew</h2>
      <div className="card pad crew-card">
        {groups.map((id) => (
          <div key={id} className="crew-group">
            <div className="crew-label">{detailLabel(id, t.type)}</div>
            <ul className="credits">{t.crewBy[id].map((c) => <CrewRow key={c.id} c={c} plain={SAME_AS_LABEL.has(id)} />)}</ul>
          </div>
        ))}
      </div>
    </>
  );
}

/** `hold`: the title is a series that is Watching in the library, so no episode counts next to the cast (spoiler line, docs/features/spoilers.md). */
const CAST_HEAD = 10;
type CastProps = { part: "cast_main" | "cast_rest"; t: Title; lib: LibItem[]; first: boolean; last: boolean; hold?: boolean };

/** The main-cast or rest-of-cast block. `first` adds the compare link, `last` adds the library connections. While `pending`, the people are shown without their extras. */
function CastBlock({ part, t, lib, people, first, last, pending, hold }: CastProps & { people: EnrichedMember[]; pending?: boolean }) {
  const shown = part === "cast_main" ? people.slice(0, MAIN_CAST) : people.slice(MAIN_CAST);
  const libKeys = Object.fromEntries(lib.map((l) => [l.key, l.status]));
  const links = new Map<string, string[]>();
  for (const c of people) for (const h of c.hits) links.set(h.key, [...(links.get(h.key) ?? []), c.name]);
  const linked = last ? [...links.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 8) : [];
  // Long casts show their first rows; the rest mounts on "Show N more" or when searched (components/CastFilter.tsx). People you know come first (see `castHead`).
  const { head, tail } = castHead(shown, pending ? 0 : CAST_HEAD);
  const known = people.filter((c) => c.hits.length > 0).length;
  const tv = t.show ? { id: t.id, episodes: t.show.episodes, hold } : undefined;
  const ttl = { title: t.title, year: t.year, type: t.type, key: t.key };
  // A series' long tail of guest parts is not listed, but the search box finds anyone who appeared.
  const extras = last && t.extras?.length ? t.extras : [];
  const mine = lib.find((x) => x.key === t.key);
  const gate = hold && !pending ? hiddenOf(markLine(t.key, mine && { status: mine.status, progress: mine.progress })) : undefined;
  const list = (
    <CastFaceScope title={t.title} titleKey={t.key} hidden={gate}>
      <ul className="credits">
        {head.map((c) => <CreditRow key={c.id} c={c} libKeys={libKeys} pending={pending} title={ttl} tv={tv} />)}
        {tail.length > 0 && (
          <MoreRows count={tail.length}>
            {tail.map((c) => <CreditRow key={c.id} c={c} libKeys={libKeys} pending={pending} title={ttl} tv={tv} />)}
          </MoreRows>
        )}
        {extras.length > 0 && (
          <MoreRows search>
            {extras.map((c) => <CreditRow key={c.id} c={{ ...c, hits: [], also: [], top: [] }} title={ttl} tv={tv} light hidden />)}
          </MoreRows>
        )}
      </ul>
    </CastFaceScope>
  );
  const total = people.length + extras.length;
  return (
    <>
      {shown.length > 0 && (
        <>
          <h2 id={part === "cast_main" ? "cast" : undefined}>{DETAIL_LABEL[part]}</h2>
          {first && !pending && known > 0 && <p className="cast-know" role="status">You know {known} of these {known === 1 ? "actor" : "actors"} from your library</p>}
          {first && <p className="small" style={{ margin: "-4px 0 10px" }}><Link href={`/?view=connect&t=${t.key}`} prefetch={false}>Compare this cast with another title</Link></p>}
          <div className={`card pad${part === "cast_main" ? " cast-main" : ""}`}>{shown.length > CAST_HEAD || extras.length ? <CastFilter total={extras.length ? total : undefined}>{list}</CastFilter> : list}</div>
        </>
      )}
      {part === "cast_main" && t.type === "tv" && t.seasons.length > 1 && <SeasonCast tv={t.id} seasons={t.seasons.map((x) => x.n)} />}
      {pending && last && shown.length > 0 && <p className="muted small" style={{ marginTop: 14 }}><span className="spin" />Finding where you know them from</p>}
      {linked.length > 0 && (
        <details className="cw" style={{ marginTop: 18 }}>
          <summary>Connections to your library<span className="cw-n">{linked.length}</span></summary>
          <p className="small" style={{ margin: "4px 0 10px" }}>Titles in your library that share cast with {t.title}.</p>
          <LinkedRows items={linked.map(([key, names]) => {
            const l = lib.find((x) => x.key === key)!;
            const more = names.length > 4 ? ` +${names.length - 4} more` : "";
            return { ...l, sub: `Shared cast: ${names.slice(0, 4).join(", ")}${more}` };
          })} />
        </details>
      )}
    </>
  );
}

/** The same block once everyone's other credits are in. */
async function CastSection({ libP, ...props }: Omit<CastProps, "lib"> & { libP: Promise<LibItem[]> }) {
  const lib = await libP;
  // The last cast block carries the hidden, searchable rest of the cast; other sources add people TMDB lacks (fails soft, never waits long).
  const more = props.last && props.t.type === "tv" ? await extraCast(props.t) : [];
  const t = more.length ? { ...props.t, extras: [...(props.t.extras ?? []), ...more] } : props.t;
  return <CastBlock {...props} t={t} lib={lib} people={await castOf(props.t, lib)} />;
}

/** Every section the user chose, in the order they chose. Crew is already in hand; cast streams in behind its own spinner. */
function Details({ t, libP, order, hold }: { t: Title; libP: Promise<LibItem[]>; order: DetailId[]; hold?: boolean }) {
  const casts = order.filter((i) => i === "cast_main" || i === "cast_rest");
  // Merge runs of adjacent crew details into one block.
  const blocks: (DetailId | CrewId[])[] = [];
  for (const id of order) {
    const last = blocks[blocks.length - 1];
    if (isCrewId(id) && Array.isArray(last)) last.push(id);
    else blocks.push(isCrewId(id) ? [id] : id);
  }
  return (
    <>
      {blocks.map((id) => Array.isArray(id) ? (
        <Suspense key={id[0]} fallback={<CrewSection ids={id} t={t} />}><FilledCrew ids={id} t={t} /></Suspense>
      ) : id === "cast_main" || id === "cast_rest" ? (
        // The cast is already known from the title itself, so show it right away; "you know them from" fills in behind it.
        <Suspense key={id} fallback={<CastBlock part={id} t={t} lib={[]} first={id === casts[0]} last={id === casts[casts.length - 1]} hold={hold} pending
          people={t.people.map((c) => ({ ...c, hits: [], also: [], top: [] }))} />}>
          <CastSection part={id} t={t} libP={libP} first={id === casts[0]} last={id === casts[casts.length - 1]} hold={hold} />
        </Suspense>
      ) : null)}
    </>
  );
}

/** Details switched off in Setup stay one tap away, folded under a single collapsed section. */
function Unchosen({ t, libP, order, hold }: { t: Title; libP: Promise<LibItem[]>; order: DetailId[]; hold?: boolean }) {
  const rest = DETAIL_IDS.filter((id) => !order.includes(id));
  if (!rest.length) return null;
  return (
    <details className="cw" style={{ marginTop: 22 }}>
      <summary>More details<span className="cw-n">{rest.length}</span></summary>
      <Details t={t} libP={libP} order={rest} hold={hold} />
    </details>
  );
}

/** The rest of the collection / universe with one-tap marks. Opens by itself once this title is marked as seen. */
async function Franchise({ t }: { t: Title }) {
  const groups = await getFranchise(t.type, t.id).catch(() => []);
  return groups.length ? <TitleFranchise groups={groups} titleKey={t.key} /> : null;
}

async function Related({ t, origin }: { t: Title; origin?: Item | null }) {
  const have = new Set((await getFranchise(t.type, t.id).catch(() => [])).flatMap((g) => g.items.map((i) => i.key)));
  const list: (Item & { rel?: string })[] = t.related.filter((r) => !have.has(r.key));
  // The title this popup was opened from is listed first, like the rest, unless the franchise list already shows it.
  if (origin && origin.key !== t.key && !have.has(origin.key)) {
    const i = list.findIndex((r) => r.key === origin.key);
    list.unshift(i >= 0 ? list.splice(i, 1)[0] : { ...origin, rel: "Opened from" });
  }
  if (!list.length) return null;
  return (
    <>
      <details className="cw" style={{ marginTop: 22 }}>
        <summary>Related<span className="cw-n">{list.length}</span></summary>
        <RelatedRows items={list} />
      </details>
    </>
  );
}

/** Header credit: the top-ranked crew detail (never the composer or the long crew tail). Same output for TMDB's data and for the Wikidata-filled version. */
function Bylines({ t, crewBy, details }: { t: Title; crewBy: CrewBy; details: DetailId[] }) {
  const byline = details.find((id): id is CrewId => isCrewId(id) && crewBy[id].length > 0 && id !== "crew_rest" && id !== "composer");
  return byline ? <div className="sh-meta">{bylineLabel(byline, t.type)} {crewBy[byline].slice(0, 2).map((p) => p.name).join(", ")}</div> : null;
}
/** TMDB's credits show at once; the gaps fill in from Wikidata behind them. */
async function FilledBylines({ t, details }: { t: Title; details: DetailId[] }) {
  return <Bylines t={t} crewBy={await fillCrew(t.type, t.imdbId, t.crewBy)} details={details} />;
}
async function FilledCrew({ ids, t }: { ids: CrewId[]; t: Title }) {
  return <CrewSection ids={ids} t={{ ...t, crewBy: await fillCrew(t.type, t.imdbId, t.crewBy) }} />;
}


/** Series facts under the title: seasons, episodes, years, and when the next episode airs (or when the last one did). Tapping it opens that episode. */
/** "Add to calendar": a plain link to a one-event .ics (a normal navigation, so iOS and Android hand it to the calendar). */
function CalLink({ k }: { k: string }) {
  return <a className="cal-link" href={`/api/event?key=${encodeURIComponent(k)}`} aria-label="Add to calendar" title="Download a calendar event">+ Calendar</a>;
}

function ShowFacts({ t, today }: { t: Title; today: string }) {
  const s = t.show!; const now = today;
  const running = isRunning(s.status);
  // An ended series needs no "last episode" line: its finale is one tap away behind the year range.
  const ep = running ? (s.next ?? s.latest) : null;
  const when = ep?.air ? (s.next ? `${fmtDate(ep.air, true)}${untilLabel(ep.air, now) ? ` (${untilLabel(ep.air, now)})` : ""}` : fmtDate(ep.air)) : "";
  const label = (e: NonNullable<typeof ep>) => `${epCode(e.s, e.e)}${e.name && !/^Episode \d+$/.test(e.name) ? ` “${e.name}”` : ""}`;
  const fin = !running ? s.latest : null;
  return (
    <>
      <YearSpan
        lead={[s.seasons ? plural(s.seasons, "season") : "", s.episodes ? plural(s.episodes, "episode") : ""].filter(Boolean).join(" · ")}
        span={yearSpan(s.first, s.last, running)}
        tail={s.status === "Canceled" ? "Cancelled" : s.status === "Ended" ? "Ended" : running ? "Still running" : ""}
        dates={running || !s.last ? `First aired ${fmtDate(s.first)}` : `${fmtDate(s.first)} – ${fmtDate(s.last)}`}
      >
        {fin && <EpisodeJump s={fin.s} e={fin.e}>Finale: {label(fin)}</EpisodeJump>}
      </YearSpan>
      {ep && (
        <div className="sh-meta">
          <EpisodeJump s={ep.s} e={ep.e}>{s.next ? "Next episode" : "Last episode"}: {label(ep)}{when ? ` · ${when}` : ""}</EpisodeJump>
          {s.next?.air && untilLabel(s.next.air, now) && <> <CalLink k={t.key} /></>}
        </div>
      )}
    </>
  );
}

/** An unreleased film: "Releases Fri 18 Dec 2026 (in 40 days)". Nothing once it is out or when TMDB has no date. */
function ReleaseLine({ date, k, today }: { date: string; k: string; today: string }) {
  const until = untilLabel(date, today);
  if (!until) return null;
  return <div className="sh-meta">Releases {fmtDate(date, true)} ({until}) <CalLink k={k} /></div>;
}

/** Opened from a person (their filmography, or their row in another title's cast): their part in this one, and for a series which episodes. */
function Focus({ t, id, hold }: { t: Title; id: number; hold?: boolean }) {
  const c = t.people.find((x) => x.id === id) ?? t.extras?.find((x) => x.id === id)
    ?? Object.values(t.crewBy).flat().find((x) => x.id === id);
  if (!c) return null;
  const eps = t.show && !hold ? epsLabel(c.eps, t.show.episodes) : "";
  return (
    <div className="card pad focus" style={{ marginTop: 14 }}>
      <PersonLink className="credit-main" pid={c.id} it={c}>
        <Avatar photo={c.photo} name={c.name} />
        <span style={{ minWidth: 0 }}>
          <span className="row-title" style={{ fontSize: 17, display: "block" }}>{c.name}</span>
          <span className="small muted">{[c.role ? `as ${c.role}` : "", eps].filter(Boolean).join(" · ")}</span>
        </span>
      </PersonLink>
      {t.show && c.credits && c.credits.length > 0 && <Appearances tv={t.id} credits={c.credits} eps={c.eps} auto show={t.title} />}
    </div>
  );
}

/** Everything about one title. Shown as the full page, and as the popup over Browse, Library and the rest. */
export default async function TitleView({ t, origin, focus }: { t: Title; origin?: Item | null; focus?: number | null }) {
  // Only this title's row and the profile gate the first paint; the whole library (cast "you know them from") streams in behind the cast.
  const libP = getLibrary().catch((): LibItem[] => []);
  const [mine, saved] = await Promise.all([getLibraryItem(t.key), getProfile()]);
  // Nobody chose a country yet (still the database default): show the one the request comes from, without saving anything.
  // The request headers are only read for that case: everyone else's first paint never waits on them.
  const hd = looksUnchosen(saved.country, saved.services) ? await headers() : null;
  const guess = hd ? guessCountry(hd.get("x-vercel-ip-country"), hd.get("accept-language")) : null;
  const guessed = !!guess && guess !== saved.country;
  const profile = guessed ? { ...saved, country: guess! } : saved;
  const rest = [typeLabel(t.type), t.runtime ? `${t.runtime} min${t.type === "tv" ? " per episode" : ""}` : "", t.genres.slice(0, 3).join(", ")].filter(Boolean);
  // The year alone is shown; the exact release date appears on hover.
  const exact = fmtDate(t.show ? t.show.first : t.release ?? "");
  const yearEl = t.show || !t.year ? null : <span title={exact || undefined}>{t.year}</span>;
  const meta = [yearEl, ...rest].filter(Boolean);
  const gaps = missingCrew(t.crewBy).length > 0 && !!t.imdbId;
  const today = todayFor(profile.country);
  const hold = isWatchingSeries(t.key, mine?.status);
  const inMiddle = mine?.status === "watching" || mine?.status === "partial";
  return (
    <FromProvider k={t.key} name={t.title} year={t.show ? undefined : t.year}>
      <div className="sh-top sh-compact" style={{ marginTop: 10 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {t.poster && <img className="sh-poster" src={img(t.poster, "w185")} alt="" />}
        <div style={{ minWidth: 0 }}>
          <h1 className="sh-title">{t.title} <RelatedButton it={t} labelled /> <GlimpseButton spec={titleSpec(t)} showText="About" /> {t.imdbId && <a className="imdb-link" href={`https://www.imdb.com/title/${t.imdbId}/`} target="_blank" rel="noopener noreferrer" aria-label="Open on IMDb" title="Open on IMDb">IMDb ↗</a>}</h1>
          <div className="sh-meta">{meta.map((x, i) => <Fragment key={i}>{i ? " · " : null}{x}</Fragment>)}{!t.show && <ImdbRate k={t.key} lead={meta.length ? " · " : ""} />}</div>
          {t.show && <ShowFacts t={t} today={today} />}
          {t.release && <ReleaseLine date={releaseFor(t.releaseBy, profile.country, t.release)} k={t.key} today={today} />}
          {mine?.newEp && <div style={{ margin: "4px 0 2px" }}><NewEpPill k={t.key} detail={newEpDetail(mine.newEp)} /></div>}
          <Suspense fallback={null}><AwardChips t={t} /></Suspense>
          {gaps
            ? <Suspense fallback={<Bylines t={t} crewBy={t.crewBy} details={profile.details} />}><FilledBylines t={t} details={profile.details} /></Suspense>
            : <Bylines t={t} crewBy={t.crewBy} details={profile.details} />}
          {t.overview && <details className="sh-ov"><summary>{t.overview}</summary><p>{t.overview}</p></details>}
        </div>
      </div>
      {/* Where to watch leads for a title you have not started; for one you are in the middle of, your place and status come first. */}
      {!inMiddle && <Where t={t} profile={profile} guessed={guessed} />}
      {t.type === "tv" && t.seasons.length > 0 && (
        <PlaceStrip item={{ key: t.key, type: t.type, id: t.id, title: t.title, year: t.year, poster: t.poster }} runtime={t.runtime} seasons={t.seasons} progress={mine?.progress ?? null}
          status={t.show?.status ?? t.status} today={today} latest={t.show?.latest ? { s: t.show.latest.s, e: t.show.latest.e } : null}
          next={t.show?.next ? { s: t.show.next.s, e: t.show.next.e, air: t.show.next.air } : null} />
      )}
      <section className="mark-card" aria-label="Your list">
        <StatusControls item={t} lib={mine} />
        {t.type === "movie" && <FilmResumeLine it={{ key: t.key, type: t.type, id: t.id, title: t.title, year: t.year, poster: t.poster }} runtime={t.runtime} of={mine?.stoppedOf ?? null} />}
        <WatchButton it={{ key: t.key, type: t.type, id: t.id, title: t.title, year: t.year, poster: t.poster }} runtime={t.runtime} progress={mine?.progress ?? null} seasons={t.type === "tv" ? t.seasons : undefined} />
      </section>
      <NoteSlot type={t.type} id={t.id} initial={mine?.note ?? ""} at="top" />
      {inMiddle && <Where t={t} profile={profile} guessed={guessed} />}
      {t.type === "tv" && t.seasons.length > 0 && <JumpNav />}
      {focus && <Focus t={t} id={focus} hold={hold} />}
      <DetailOrder initial={profile.details} type={t.type} />
      <Details t={t} libP={libP} order={profile.details} hold={hold} />
      <Unchosen t={t} libP={libP} order={profile.details} hold={hold} />
      {t.type === "tv" && t.seasons.length > 0 && (
        <Episodes item={{ id: t.id, title: t.title, year: t.year, poster: t.poster }} seasons={t.seasons} progress={mine?.progress ?? null} status={mine?.status ?? null} today={today}
          ended={!!t.show && !isRunning(t.show.status)} latest={t.show?.latest ?? null} next={t.show?.next ?? null} />
      )}
      <Suspense fallback={null}><AwardsSection t={t} /></Suspense>
      <Suspense fallback={null}><Franchise t={t} /></Suspense>
      <Suspense fallback={null}><Related t={t} origin={origin} /></Suspense>
      <NoteSlot type={t.type} id={t.id} initial={mine?.note ?? ""} at="bottom" />
    </FromProvider>
  );
}
