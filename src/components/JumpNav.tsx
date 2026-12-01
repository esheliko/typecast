"use client";

/** Series pages are long: two jump links to the parts people come for (Episodes sits below the cast). Scrolls the popup or the page; writes nothing. */
export default function JumpNav() {
  const go = (sel: string) => {
    const el = document.querySelector<HTMLElement>(sel);
    if (!el) return;
    el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };
  return (
    <nav className="jump-nav" aria-label="Go to">
      <span className="jump-k" aria-hidden="true">Go to</span>
      <button type="button" onClick={() => go("#episodes")}>Episodes <span aria-hidden="true">↓</span></button>
      <button type="button" onClick={() => go(".cast-main")}>Cast <span aria-hidden="true">↓</span></button>
    </nav>
  );
}
