import { StatsLink } from "@/components/StatsInstant";
import LibraryLoading from "@/components/LibraryLoading";

/**
 * The Library page's shape while it loads (docs: S1). Same wrappers and classes as the real page (head, the two slim Watch next / Upcoming bars,
 * chips, sort bar, count, rows with their star/pill/mark slots), so the swap does not move anything, on a phone or on a desktop.
 */
const bar = (w: number | string, h: number, extra?: React.CSSProperties) => <span className="sk-b" style={{ display: "block", width: w, height: h, ...extra }} />;

/** A tap on the Library tab shows the real list at once, from the rows the app already holds; a hard load (or no rows) shows the skeleton. Stats gets its own (LibraryLoading). */
export default function Loading() {
  return <LibraryLoading fallback={<Skeleton />} />;
}

function Skeleton() {
  return (
    <div className="page" aria-busy="true">
      <div className="page-head"><h1>Library</h1><StatsLink /></div>
      <div className="lib-top lib-sk-top" aria-hidden="true">{bar("100%", 44, { borderRadius: 12 })}</div>
      <div className="lib-stick" aria-hidden="true">
        <div className="chips scroll lib-chips">{Array.from({ length: 5 }, (_, i) => <span key={i} className="sk-b chip" style={{ width: 78, height: 34 }} />)}</div>
        <div className="bz-bar" style={{ marginTop: 12 }}>{bar(190, 34, { borderRadius: 999 })}{bar(120, 34, { borderRadius: 999 })}</div>
      </div>
      <p className="muted mono lib-count" style={{ margin: "10px 2px 0", fontSize: 13, visibility: "hidden" }}>0 titles</p>
      <div className="card" style={{ marginTop: 14 }} aria-hidden="true"><ul className="rows">
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i} className="row lib-row">
            <div className="row-link"><span className="sk-b thumb" /><span className="row-main" style={{ display: "grid", gap: 8 }}>{bar("55%", 16)}{bar("32%", 12)}</span></div>
            <div className="lib-meta">{bar(104, 22)}{bar(70, 22)}<span style={{ marginLeft: "auto" }}>{bar(106, 30, { borderRadius: 999 })}</span></div>
          </li>
        ))}
      </ul></div>
    </div>
  );
}
