/** Smooth scrolling unless the user asked for reduced motion (then the jump is instant). Browser only. */
export const smooth = (): ScrollBehavior =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
