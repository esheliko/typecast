import { Suspense } from "react";
import { cookies } from "next/headers";
import { BgTracker, PendingPopup } from "@/components/Modal";
import Tabs, { ShellInert } from "@/components/Tabs";
import { GlimpseLineFeed, GlimpseProvider } from "@/components/Glimpse";
import RecheckOnce from "@/components/RecheckOnce";
import ScrollKeeper from "@/components/ScrollKeeper";
import HeaderHeight from "@/components/HeaderHeight";
import { HomeSearch } from "@/components/HomeSearch";
import { StatsPending } from "@/components/StatsInstant";
import { ImportProvider } from "@/components/ImportState";
import { LibProvider } from "@/components/cast/LibState";
import { LibItemsProvider } from "@/components/LibItems";
import { getLibrary } from "@/lib/library";
import { packMark } from "@/lib/marks";
import { PageLineProvider } from "@/components/PageLine";
import UsageLog from "@/components/UsageLog";
import { usageFor } from "@/lib/usage-server";
import { WatchProvider, WatchingLink, WatchingPending } from "@/components/Watching";
import { parseWatch, WATCH_COOKIE } from "@/lib/watching";

export default async function AppLayout({ children, modal }: { children: React.ReactNode; modal: React.ReactNode }) {
  // Marks are decoration: if the database blips, the shell and the page's own error handling should still work.
  const [libOrNull, jar, logged] = await Promise.all([getLibrary().catch(() => null), cookies(), usageFor().then((u) => u.mode !== "off").catch(() => false)]);
  const lib = libOrNull ?? [];
  const watch = parseWatch(jar.get(WATCH_COOKIE)?.value);
  // GlimpseProvider wraps LibProvider: the franchise sheet (rendered by LibProvider) has glimpse buttons too.
  // One set of marks for every page and for the title popup, so a title marked anywhere is marked everywhere at once.
  const marks = Object.fromEntries(lib.map((l) => [l.key, packMark({ status: l.status, priority: l.priority, rich: l.rating > 0 || !!l.note.trim(), fresh: l.status === "watching" && l.newEp ? (l.newEp.season ? "season" : "episode") : undefined, progress: l.progress, stopped: l.type === "movie" && l.stoppedMin ? l.stoppedMin : undefined })]));
  return (
    <GlimpseProvider>
      <LibProvider packed={marks}>
      <LibItemsProvider items={libOrNull}>
      <ImportProvider>
      <WatchProvider initial={watch}>
      <PageLineProvider>
      <GlimpseLineFeed />
      <Suspense fallback={null}><BgTracker /></Suspense>
      <ScrollKeeper />
      <RecheckOnce />
      <UsageLog on={logged} />
      <a className="skip" href="#main">Skip to content</a>
      <header className="top"><div className="top-in">
        <div className="logo"><span className="mark" aria-hidden="true" />Typecast</div>
        <Tabs where="top" />
        <WatchingLink />
      </div></header>
      <HeaderHeight />
      <ShellInert />
      <main className="wrap" id="main" tabIndex={-1}><HomeSearch />{children}<Suspense fallback={null}><StatsPending /></Suspense></main>
      <Tabs where="bottom" />
      {modal}
      <PendingPopup />
      <Suspense fallback={null}><WatchingPending /></Suspense>
      </PageLineProvider>
      </WatchProvider>
      </ImportProvider>
      </LibItemsProvider>
      </LibProvider>
    </GlimpseProvider>
  );
}
