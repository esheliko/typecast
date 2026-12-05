"use client";
import { useEffect, useState } from "react";
import { useHomeSearching } from "../HomeSearch";
import Browse, { type BrowseProps } from "./Browse";
import Connect, { type Mode } from "./Connect";
import WhoSearch from "../WhoSearch";
import type { BrowseItem, Item, PersonLite } from "@/lib/types";

export type View = "browse" | "connect" | "who";
export interface HomeProps {
  view: View;
  browse: BrowseProps;
  connect: { mode: Mode; a: { kind: "person"; p: PersonLite } | { kind: "title"; t: Item } | null };
  /** Titles in progress, with their episode as the subtitle. */
  watching: (BrowseItem & { sub: string })[];
}

export default function CastHome({ view: initialView, browse, connect, watching }: HomeProps) {
  const [view, setView] = useState<View>(initialView);
  // The search box itself is in the app layout (components/HomeSearch.tsx), so it shows before this page's data arrives.
  const searching = useHomeSearching();
  const [connectOpened, setConnectOpened] = useState(initialView === "connect");
  const [whoOpened, setWhoOpened] = useState(initialView === "who");

  // The title popup can link back here (Compare this cast…) while this page stays mounted, so follow new links in.
  const aKey = connect.a ? (connect.a.kind === "person" ? `p${connect.a.p.id}` : connect.a.t.key) : "";
  useEffect(() => { if (initialView === "connect") { setView("connect"); setConnectOpened(true); } }, [initialView, aKey]);

  function go(v: View) {
    setView(v);
    if (v === "connect") setConnectOpened(true);
    if (v === "who") setWhoOpened(true);
    const u = new URL(window.location.href);
    u.searchParams.delete("m");
    if (v === "browse") u.searchParams.delete("view"); else u.searchParams.set("view", v);
    window.history.replaceState(window.history.state, "", u);
  }

  return (
    <>
      <div className="page cast-home">
        <div hidden={searching}>
          <div className="views" role="tablist" aria-label="Browse tab">
            <button role="tab" type="button" aria-selected={view === "browse"} onClick={() => go("browse")}>Browse</button>
            <button role="tab" type="button" aria-selected={view === "connect"} onClick={() => go("connect")}>Connections</button>
            <button role="tab" type="button" aria-selected={view === "who"} onClick={() => go("who")}>Who&rsquo;s that?</button>
          </div>
          {/* Both views stay mounted so switching back keeps your place, filters and picks. */}
          <div hidden={view !== "browse"}>
            <Browse {...browse} /></div>
          <div hidden={view !== "connect"}>{connectOpened ? <Connect key={aKey} initialMode={connect.mode} initialA={connect.a} /> : null}</div>
          <div hidden={view !== "who"}>{whoOpened ? <WhoSearch watching={watching.filter((w) => w.type === "tv").map((w) => ({ key: w.key, type: w.type, title: w.title, poster: w.poster }))} /> : null}</div>
        </div>
      </div>
    </>
  );
}
