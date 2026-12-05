import Link from "next/link";
import { BarList, Extreme, Stat, StatCard, YearPicker } from "@/components/Stats";
import type { libraryStats, StatYear } from "@/lib/stats";
import { STATUS_LABEL, type Status } from "@/lib/types";

/** Below this many watched titles the charts would be mostly empty bars: a friendly card stands in for them. */
export const FEW = 3;
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const date = (ms: number) => new Date(ms).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/**
 * The Stats page from the library alone (counts, streak, bars), with `tmdb` (the TMDB cards, or their placeholder) after it.
 * No hooks and no server calls: the server page renders it, and so does the loading screen from the rows the app already holds (StatsInstant).
 */
export default function StatsBody({ s, year, years, tmdb }: { s: ReturnType<typeof libraryStats>; year: StatYear; years: number[]; tmdb: React.ReactNode }) {
  const when = year === "all" ? "all time" : String(year);
  const status = (["watched", "watching", "partial", "watchlist"] as Status[]).map((k) => ({ label: STATUS_LABEL[k], n: s.byStatus[k] }));
  return (
    <div className="page">
      <div className="page-head"><h1>Stats</h1><Link href="/library"><span aria-hidden="true">‹</span> Library</Link></div>
      <YearPicker years={years} current={year} />
      {s.total === 0 ? <p className="muted" style={{ marginTop: 20 }}>Nothing to count yet. Mark a few titles as watched.</p> : (
        <>
          <div className="stat-grid three">
            <Stat value={s.watched} label={`Watched, ${when}`} note={`${plural(s.films, "film")} · ${plural(s.series, "series", "series")}`} />
            <Stat value={s.avgRating == null ? "–" : s.avgRating.toFixed(1)} label="Average rating" note={s.rated ? `${plural(s.rated, "rated title")}` : "No ratings yet"} />
            <Stat value={s.streak && s.streak.weeks > 1 ? <>{s.streak.weeks}<span className="stat-u"> {s.streak.weeks === 1 ? "week" : "weeks"}</span></> : "–"} label="Longest streak" note={s.streak && s.streak.weeks > 1 ? (`${date(s.streak.from)} to ${date(s.streak.to)}`) : "Watch in a few weeks running"} />
          </div>
          {s.watched < FEW && (
            <section className="card stat-few" aria-label="Trends">
              <h3>Your trends start here</h3>
              <p className="muted">Charts for months, ratings, decades, genres and favourite people appear once you have logged about {FEW} titles{year === "all" ? "" : ` in ${year}`}. You are at {s.watched}.</p>
              <Link className="btn gold" href="/">Find something you have seen</Link>
            </section>
          )}
          <div className="stat-cards">
            <StatCard title="Your library"><BarList rows={status} /></StatCard>
            {s.watched >= FEW && <><StatCard title="Watched per month, last 12 months"><BarList rows={s.perMonth} empty="Nothing watched in the last 12 months." /></StatCard>
            <StatCard title="Watched per year"><BarList rows={s.perYear} empty="No watch dates yet." /></StatCard>
            <StatCard title={`Ratings, ${when}`}>
              <BarList rows={s.ratings.map((n, i) => ({ label: "★".repeat(i + 1), say: plural(i + 1, "star"), n })).reverse()} empty="No ratings yet." />
            </StatCard>
            <StatCard title={`Release decades, ${when}`}>
              <BarList rows={s.decades} empty="Nothing watched yet." />
              <Extreme label="Oldest" it={s.oldest} />
              <Extreme label="Newest" it={s.newest} />
            </StatCard></>}
          </div>
          {s.watched >= FEW && tmdb}
        </>
      )}
    </div>
  );
}
