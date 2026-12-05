import { ChipsSkeleton, GridSkeleton } from "@/components/Skeletons";
import { HideWhileSearching } from "@/components/HomeSearch";

/** Shown while a tab loads on the first visit; the Browse tab is by far the most common one, so it's shaped like Browse. */
export default function Loading() {
  // The search box above it is real already (components/HomeSearch.tsx, in the layout); this stands in for the rest.
  return <HideWhileSearching><div className="page" aria-busy="true"><ChipsSkeleton n={6} w={92} /><GridSkeleton /></div></HideWhileSearching>;
}
