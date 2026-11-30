"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Mounts counted per document: only the first one can be "a shared link opened cold" (later ones follow in-app navigation). */
let mounts = 0;

/** True when this page was opened straight from a link (a shared URL, a bookmark): nothing of ours to go back to, and the entry before it may be a blank tab. */
function openedCold(first: boolean): boolean {
  if (!first) return false;
  let sameSite = false;
  try { sameSite = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch { /* no referrer */ }
  return !sameSite && window.history.length <= 2;
}

/** "Back" in the app; on a page opened cold it is "Browse" and goes to the home page instead of a dead end (about:blank, or nothing in an installed app). */
export default function BackButton() {
  const router = useRouter();
  const [cold, setCold] = useState(false);
  useEffect(() => { mounts += 1; setCold(openedCold(mounts === 1)); }, []);
  return (
    <button className="back" onClick={() => (cold || window.history.length <= 1 ? router.push("/") : router.back())}>
      <span aria-hidden="true">&#8249;</span> {cold ? "Browse" : "Back"}
    </button>
  );
}
