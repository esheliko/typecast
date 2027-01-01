"use client";
import { useEffect } from "react";

// Browsers keep a <select> focused after a tap and a pick, and count it as :focus-visible, so CSS alone cannot tell a tap from the
// keyboard. Put `data-touch` on <html> while the last input was a finger or pen; globals.css then draws no focus ring on menus.
// Any key press removes it, so a keyboard attached to a phone or tablet still gets its ring.
export default function TouchFocus() {
  useEffect(() => {
    const root = document.documentElement;
    const down = (e: PointerEvent) => { root.toggleAttribute("data-touch", e.pointerType !== "mouse"); };
    const key = () => { root.removeAttribute("data-touch"); };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("keydown", key, true);
    };
  }, []);
  return null;
}
