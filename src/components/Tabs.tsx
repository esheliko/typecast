"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { atLeast, levelFromCookie } from "@/lib/cpu-level";

const TABS = [
  { href: "/", label: "Browse", icon: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>' },
  { href: "/library", label: "Library", icon: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 9h16M9 4v16"/>' },
  { href: "/setup", label: "Settings", icon: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.4"/><circle cx="15" cy="17" r="2.4"/>' },
];

export default function Tabs({ where }: { where: "top" | "bottom" }) {
  const path = usePathname();
  // Both bars are in the page and CSS shows one of them; only the shown one prefetches, so each tab's page is not fetched twice.
  const nav = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  // A hard load of a title or person is replayed as a popup over the page underneath (RestorePopup), which fetches that page itself: the tabs wait until a page
  // that is not a popup is on screen, so "/" is not asked for by both. Once armed it stays armed (opening a popup later does not switch prefetching off and on).
  // `armed` is that first page (null until then); its own tab is the page just fetched, so it never prefetches.
  const [armed, setArmed] = useState<string | null>(null);
  const inPopup = /^\/(title|person)(\/|$)/.test(path);
  useEffect(() => { if (!inPopup) setArmed((a) => a ?? path); }, [inPopup, path]);
  // Past the "ok" budget level there is no prefetching at all (read once the page is up; the cookie is set by the proxy).
  const [lean, setLean] = useState(false);
  useEffect(() => { setLean(atLeast(levelFromCookie(document.cookie), "lean")); }, []);
  useEffect(() => {
    const check = () => setShown(!!nav.current && getComputedStyle(nav.current).display !== "none");
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);
  // Prefetch a tab only once a pointer or finger reaches for it (2026-11-29, server CPU budget): prefetching every tab on every app open re-rendered
  // Library and Settings on the server each time, about a sixth of all server CPU. Touchstart/hover still gives a head start; loading.tsx covers the rest.
  // Separately, every tab's loading screen (its loading.tsx, no server data and no TMDB) is prefetched as soon as the app is up (`prefetch` null =
  // Next's "auto": dynamic routes only down to loading.tsx). A tap then paints at once; Library's loading screen is the real list
  // (LibraryInstant, from the rows the layout already loaded), the rest show their skeleton while the page comes.
  const [want, setWant] = useState<Set<string>>(() => new Set());
  const intent = (h: string) => () => {
    if (want.has(h) || atLeast(levelFromCookie(document.cookie), "lean")) return;
    setWant((w) => new Set(w).add(h));
  };
  const active = (h: string) => (h === "/" ? path === "/" || path.startsWith("/title") || path.startsWith("/person") : path.startsWith(h));
  return (
    <nav ref={nav} className={where === "top" ? "tabs-top" : "tabs-bottom"} aria-label="Sections">
      {TABS.map((t) => (
        <Link key={t.href} className="tab" href={t.href} prefetch={!(shown && armed !== null && t.href !== armed && !lean) ? false : want.has(t.href) ? true : null} aria-current={active(t.href) ? "page" : undefined}
          onPointerEnter={intent(t.href)} onTouchStart={intent(t.href)} onFocus={intent(t.href)}
          onClick={() => { if (t.href === "/" && path === "/") window.dispatchEvent(new Event("tc:clear-search")); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: t.icon }} />
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/** While the full-screen /watching overlay covers the shell, the header, tab bars and skip link are inert: no invisible Tab stops and no screen-reader reach behind it. */
export function ShellInert() {
  const path = usePathname();
  const on = path.startsWith("/watching");
  useEffect(() => {
    if (!on) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>("header.top, nav.tabs-bottom, a.skip"));
    els.forEach((e) => e.setAttribute("inert", ""));
    return () => els.forEach((e) => e.removeAttribute("inert"));
  }, [on]);
  return null;
}
