import { img } from "@/lib/img";
import type { Profile, Provider, Title } from "@/lib/types";
import Link from "next/link";
import { whereVerdict } from "@/lib/where";

function regionName(cc: string): string {
  try { return new Intl.DisplayNames(["en"], { type: "region" }).of(cc) ?? cc; } catch { return cc; }
}

function Logo({ x }: { x: Provider }) {
  return x.logo
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={img(x.logo, "w92")} alt={x.name} title={x.name} />
    : <span className="pill">{x.name}</span>;
}

const SOURCE = "Streaming data comes from JustWatch via TMDB. It can be incomplete or out of date.";

/**
 * Where to watch. The data is JustWatch's, through TMDB, and it has gaps: a country with no entry is "we don't know",
 * never "not available". One line when there is something to say ("STREAMING ON [logos] · In Israel · change"); when the user's country has
 * nothing, one short line with the explanation one tap away (a native <details>, no JavaScript).
 */
export function Where({ t, profile, guessed }: { t: Title; profile: Profile; /** The country was guessed from the request (nothing saved); say so. */ guessed?: boolean }) {
  const cc = profile.country;
  const country = regionName(cc);
  const mine = new Set(profile.services);
  const v = whereVerdict(t.prov, cc);
  const p = t.prov[cc];
  const change = <span className="muted sh-cc" title={SOURCE}>{guessed ? "Showing" : "In"} {country} · <Link href="/setup" prefetch={false} aria-label={`Change country (now ${country}) in settings`}>change</Link></span>;

  if (v.kind === "here") {
    const hit = [...new Set(v.stream.filter((x) => mine.has(x.id)).map((x) => x.name))];
    const logos = [...v.stream].sort((a, b) => Number(mine.has(b.id)) - Number(mine.has(a.id)));
    // With no services picked in Settings there is no "yours" and "others": just say where it streams, without the red.
    const label = hit.length ? "On your services" : mine.size ? "Other services" : "Streaming on";
    const extra = [p?.rent?.length ? "Rent" : "", p?.buy?.length ? "Buy" : ""].filter(Boolean).join(" · ");
    return (
      <div className={`sh-where ${hit.length ? "ok" : !mine.size ? "any" : "no"}`}>
        <b>{label}</b>
        <span className="sh-logos">{logos.map((x) => <Logo key={x.id} x={x} />)}</span>
        {extra && <span className="muted sh-x">+ {extra}</span>}
        {change}
        {p?.link && <a href={p.link} target="_blank" rel="noopener noreferrer">All options</a>}
      </div>
    );
  }

  if (v.kind === "paid") {
    return (
      <div className="sh-where no">
        <b>Rent or buy only</b>
        {change}
        {p?.link && <a href={p.link} target="_blank" rel="noopener noreferrer">All options</a>}
      </div>
    );
  }

  if (v.kind === "elsewhere") {
    const names = v.countries.slice(0, 3).map(regionName);
    const more = v.countries.length - names.length;
    return (
      <details className="sh-where sh-where-d any">
        <summary><b>No data for {country}</b><span className="sh-more">Details</span></summary>
        <div className="sh-where-body">
          <span className="sh-logos">{v.services.map((x) => <Logo key={x.id} x={x} />)}</span>
          <span className="muted">
            Streams on {v.services.map((x) => x.name).join(", ")} in {names.join(", ")}{more > 0 ? ` and ${more} more` : ""}.
            We don&apos;t have data for {country}, so we can&apos;t tell whether it&apos;s available there.
          </span>
          {change}
        </div>
      </details>
    );
  }

  return (
    <details className="sh-where sh-where-d any">
      <summary><b>No streaming data</b><span className="sh-more">Details</span></summary>
      <div className="sh-where-body">
        <span className="muted">No streaming service is listed for this title in any country. That may mean it isn&apos;t streaming, or that the data is missing.</span>
        {change}
      </div>
    </details>
  );
}
