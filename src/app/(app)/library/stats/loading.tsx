import { StatsSkeleton } from "@/components/Skeletons";
import StatsInstant from "@/components/StatsInstant";

/** Tapping Stats shows the library's own numbers at once (StatsInstant); a hard load shows the skeleton. */
export default function Loading() { return <StatsInstant fallback={<StatsSkeleton />} />; }
