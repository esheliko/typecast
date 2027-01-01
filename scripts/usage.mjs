#!/usr/bin/env node
// Reads the usage log (docs/features/usage-log.md), newest visit first, times in Israel time. Private data: never paste it into a commit, PR or issue.
//   node scripts/usage.mjs                 the last 7 days
//   node scripts/usage.mjs --days 30
//   node scripts/usage.mjs --searches      searches only
//   node scripts/usage.mjs --problems      only searches with no tap, slow pages or requests, failures, long scrolling, errors
//   node scripts/usage.mjs --user dana     one account (start of its email)
//   node scripts/usage.mjs --json          raw rows
// Access: the Supabase Management API, like scripts/migrate.mjs (SUPABASE_ACCESS_TOKEN, or the proxy in Claude sessions).
import { spawnSync } from 'node:child_process';
import { apiError, projectRef } from './migrate-lib.mjs';

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const days = Math.min(90, Math.max(1, Number(argv[argv.indexOf('--days') + 1]) || 7));
const who = has('--user') ? String(argv[argv.indexOf('--user') + 1] ?? '').toLowerCase().replace(/[^a-z0-9@._+-]/g, '') : '';
const ref = projectRef(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '');
const token = process.env.SUPABASE_ACCESS_TOKEN || (process.env.HTTPS_PROXY ? 'dummy' : '');
if (!ref || !token) { console.error('Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_ACCESS_TOKEN'); process.exit(2); }

// curl, not fetch: Node's fetch ignores the proxy used in Claude sessions. The token goes in through stdin, never argv.
const query = `select l.id, l.at, split_part(u.email, '@', 1) as who, l.visit, l.device, l.build, l.events from public.usage_log l join auth.users u on u.id = l.user_id where l.at > now() - interval '${days} days'${who ? ` and starts_with(lower(u.email), '${who}')` : ''} order by l.id desc limit 500`;
const cfg = [`header = "Authorization: Bearer ${token}"`, 'header = "Content-Type: application/json"', `data-binary = ${JSON.stringify(JSON.stringify({ query }))}`].join('\n');
const r = spawnSync('curl', ['-sS', '--max-time', '30', '-X', 'POST', '-K', '-', '-w', '\n%{http_code}', `https://api.supabase.com/v1/projects/${ref}/database/query`], { input: cfg, encoding: 'utf8', maxBuffer: 64e6 });
if (r.status !== 0) { console.error('curl failed:', String(r.stderr).slice(0, 200)); process.exit(1); }
const cut = r.stdout.lastIndexOf('\n'), status = Number(r.stdout.slice(cut + 1));
let rows; try { rows = JSON.parse(r.stdout.slice(0, cut)); } catch { rows = r.stdout.slice(0, cut); }
if (status < 200 || status >= 300) { console.error(apiError(status, rows)); process.exit(1); }
if (has('--json')) { console.log(JSON.stringify(rows, null, 1)); process.exit(0); }

const il = (t, o) => new Date(t).toLocaleString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit', second: '2-digit', ...o });
const day = { day: '2-digit', month: 'short' };
const list = (v) => (Array.isArray(v) ? v : []);
const line = (e) => {
  if (e.e === 'search') {
    const taps = list(e.taps).map((t) => `${t.i >= 0 ? `#${t.i + 1} ` : ''}${list(e.shown)[t.i]?.[2] ?? t.to}`);
    const shown = list(e.shown).slice(0, 5).map((s, i) => `${i + 1}. ${s[2]}${s[0] ? ` [${s[0]}]` : ''}`).join(', ');
    return `search "${e.q}"${e.in ? ` in ${e.in}` : ''}${e.where === 'who' ? ' (Who\'s that?)' : ''}: ${e.ms} ms, ${e.n} results${e.fix ? `, corrected to "${e.fix}"` : ''}${e.err ? `, ERROR ${e.err}` : ''}; ${taps.length ? `tapped ${taps.join(', ')}` : `NO TAP (${e.end} after ${Math.round(e.stay / 1000)} s)`}${shown ? `\n             ${shown}` : ''}`;
  }
  if (e.e === 'open') return `opened: server ${e.first} ms, first paint ${e.paint ?? '?'} ms, loaded ${e.load} ms (${e.how}${e.app ? ', installed app' : ''}, ${e.w}x${e.h})`;
  if (e.e === 'page') return `page ${e.p}${e.gave != null ? `: LEFT BEFORE READY after ${e.gave} ms` : e.ms != null ? `: ready ${e.ms} ms${e.pics != null ? `, pictures ${e.pics} ms` : ''}` : ''}`;
  if (e.e === 'scroll') return `SCROLLED ${e.n} screens on ${e.p} in ${Math.round(e.ms / 1000)} s, ${e.turns} turns, then ${e.to}`;
  if (e.e === 'slow') return `SLOW ${e.p}: ${e.ms} ms`;
  if (e.e === 'fail') return `FAILED ${e.p}: ${e.s} after ${e.ms} ms`;
  if (e.e === 'error') return `ERROR ${e.msg}${e.digest ? ` (reference ${e.digest})` : ''}${e.at ? ` at ${e.at}` : ''} on ${e.p}`;
  return JSON.stringify(e);
};
const keep = (e) => (has('--problems') ? ['slow', 'fail', 'error', 'scroll'].includes(e.e) || (e.e === 'page' && (e.ms >= 2500 || e.gave >= 1000)) || (e.e === 'search' && !list(e.taps).length && !e.again) : has('--searches') ? e.e === 'search' : true);
let n = 0;
for (const row of rows) {
  const ev = list(row.events).filter(keep).sort((a, b) => a.t - b.t);
  if (!ev.length) continue;
  n++;
  const dev = /iPhone|iPad|Android|Mac|Windows|Linux/.exec(row.device ?? '')?.[0] ?? '?';
  console.log(`\n${il(row.at, day)} IL · ${row.who} · ${dev} · visit ${row.visit}${row.build ? ` · build ${row.build}` : ''}`);
  for (const e of ev) console.log(`  ${il(e.t)}  ${line(e)}`);
}
if (!n) console.log(`Nothing logged in the last ${days} days${has('--problems') || has('--searches') ? ' for this filter' : ''}.`);
