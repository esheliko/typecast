import { Suspense } from "react";
import DetailOrder from "@/components/DetailOrder";
import ChangePassword from "@/components/ChangePassword";
import InstallButton from "@/components/InstallButton";
import LetterboxdPanel from "@/components/LetterboxdPanel";
import ProfileForm from "@/components/ProfileForm";
import RestoreBackup from "@/components/RestoreBackup";
import SettingRow from "@/components/SettingRow";
import { DETAIL_IDS } from "@/lib/details";
import ManageUsers from "@/components/ManageUsers";
import { signOut } from "@/app/actions";
import { listUsers } from "@/app/users-actions";
import { isAdminEmail } from "@/lib/admin";
import { cpuLevel, cpuTotals } from "@/lib/cpu-budget";
import CalendarFeed from "@/components/CalendarFeed";
import { getCalendarToken, getProfile } from "@/lib/library";
import { supabaseServer } from "@/lib/supabase/server";
import { usageFor } from "@/lib/usage-server";

export const metadata = { title: "Settings" };

export default async function Setup() {
  const [profile, { data }, cal, usage] = await Promise.all([getProfile(), supabaseServer().then((sb) => sb.auth.getClaims()), getCalendarToken(), usageFor()]);
  const admin = isAdminEmail(data?.claims?.email as string | undefined);
  return (
    <div className="page">
      <h2>Preferences</h2>
      <ProfileForm initial={profile} />
      <div className="card set" style={{ marginTop: 10 }}>
        <SettingRow label="Details shown" value={`${profile.details.length} of ${DETAIL_IDS.length}`}>
          <DetailOrder initial={profile.details} always />
        </SettingRow>
      </div>
      <h2>Import and sync</h2>
      <div className="card set"><LetterboxdPanel link={profile.letterboxd} />{cal.available && <CalendarFeed initial={cal.token} />}</div>
      {admin && <><h2>Users</h2><Suspense fallback={<div className="card set" aria-busy="true"><div className="srow"><span className="muted">Loading users…</span></div></div>}><Users /></Suspense><CpuLine /></>}
      <h2>Account</h2>
      <div className="card set">
        <div className="srow"><span>Signed in</span><span className="sval"><span>{data?.claims?.email as string | undefined}</span></span></div>
        <a className="srow" href="/api/export" download><span>Export backup</span><span className="sval"><span className="chev" aria-hidden="true">›</span></span></a>
        <RestoreBackup />
        <ChangePassword />
        <SettingRow label="Install app"><div className="small muted"><InstallButton /></div></SettingRow>
        <form action={signOut}><button className="srow link" type="submit"><span>Sign out</span><span className="sval"><span className="chev" aria-hidden="true">›</span></span></button></form>
      </div>
      {usage.mode !== "off" && <p className="muted small">Typecast keeps a usage log to find and fix problems: your searches, the results shown, what you tap there, pages you open, how long they take to load, how far you scroll, and errors. It is kept for up to 90 days, and only the person who runs Typecast can read it.</p>}
      <p className="foot">This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability data is provided by JustWatch.</p>
    </div>
  );
}

/** Admin only. Streams in after the rest of Settings: listing users is a round trip to the auth admin API and used to hold up the whole page. */
async function Users() {
  const users = await listUsers().catch(() => null);
  return users ? <div className="card set"><ManageUsers users={users} /></div> : <p className="muted small">Couldn&apos;t load users. Check that SUPABASE_SERVICE_ROLE_KEY is set.</p>;
}

/** Admin only: the server CPU this app measured (docs/features/cpu-budget.md). Shows the last totals this server instance heard; nothing when unknown. */
function CpuLine() {
  const t = cpuTotals();
  if (!t.known) return null;
  const min = (ms: number) => Math.round(ms / 6000) / 10;
  const level = cpuLevel();
  const note = { ok: "", lean: " · saving: background loading is off", low: " · saving: extras are off", stop: " · resting" }[level];
  return <p className="muted small">Server CPU: {min(t.today)} min today, {min(t.month)} of {min(t.budget)} min {t.since ? `since ${t.since}` : "in the last 30 days"}{note}.</p>;
}
