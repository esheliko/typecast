"use client";
import { smooth } from "@/lib/motion";

/**
 * Series pages are long: two jump links to the parts people come for (Episodes sits below the cast). Scrolls the popup or the page; writes nothing.
 * Episodes goes to your own next episode when that is further down than the first screen of the list; the list knows which one that is (Episodes.tsx).
 */
export default function JumpNav() {
  const cast = () => document.querySelector<HTMLElement>("#cast")?.scrollIntoView({ behavior: smooth(), block: "start" });
  return (
    <nav className="jump-nav" aria-label="Go to">
      <span className="jump-k" aria-hidden="true">Go to</span>
      <button type="button" onClick={() => window.dispatchEvent(new Event("tc:episodes"))}>Episodes <span aria-hidden="true">↓</span></button>
      <button type="button" onClick={cast}>Cast <span aria-hidden="true">↓</span></button>
    </nav>
  );
}
