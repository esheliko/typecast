"use client";
import { createContext, useContext } from "react";
import type { LibItem } from "@/lib/types";

const Ctx = createContext<LibItem[] | null>(null);

/**
 * The library rows the app layout already loaded (for the marks), kept on the client so Library can draw its list
 * the moment its tab is tapped (`LibraryInstant` in library/loading.tsx) instead of waiting for the server.
 */
export function LibItemsProvider({ items, children }: { items: LibItem[] | null; children: React.ReactNode }) {
  return <Ctx.Provider value={items}>{children}</Ctx.Provider>;
}

/** The layout's library rows, or null when they are not known (then show a skeleton). */
export function useLibItems(): LibItem[] | null {
  return useContext(Ctx);
}
