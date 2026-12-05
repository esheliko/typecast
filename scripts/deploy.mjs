#!/usr/bin/env node
// Deploys main to production. Run by .github/workflows/deploy.yml after `verify` passes on a push to main.
//
//   node scripts/deploy.mjs <sha> [--force] [--dry]
//
// 1. Skips if <sha> is no longer the head of main (the newer commit's own run deploys it).
// 2. Applies pending database migrations (scripts/migrate.mjs); a failed migration stops the deploy.
// 3. Deploys only if a site file changed since the commit that is live now (docs, tests, scripts, migrations alone do not).
// 4. Daily cap guard: Vercel Hobby allows 100 deployments per rolling 24 h for the whole account. At CAP_SKIP or more it skips;
//    the change is not lost: the next green merge or the 3-hourly scheduled run deploys main's head (it diffs against what is live).
//    --force deploys anyway. --dry prints the decision and changes nothing.
// Needs VERCEL_TOKEN (and SUPABASE_ACCESS_TOKEN + NEXT_PUBLIC_SUPABASE_URL for migrations). Never prints a secret.
import { execFileSync } from 'node:child_process';
import { needsDeploy } from './deploy-lib.mjs';

const PROJECT = 'prj_htusg5FPMRrzdb13rRG8flOxXBdU';
const TEAM = 'team_qGoklBrMP6rta9mkHDjVJUMq';
const REPO_ID = 1449507354;
const CAP_SKIP = 90; // of Hobby's 100 per 24 h (api-deployments-free-per-day), leaving room for a manual --force

const argv = process.argv.slice(2);
const sha = argv.find((a) => /^[0-9a-f]{40}$/.test(a));
const FORCE = argv.includes('--force');
const DRY = argv.includes('--dry');
const log = (...a) => console.log('[deploy]', ...a);
const fail = (msg) => { console.log(`::error::${msg}`); process.exit(1); };
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64e6 }).trim();

function vercel(method, path, body) {
  const args = ['-sS', '-X', method, '-H', 'content-type: application/json', '-w', '\n%{http_code}', '--max-time', '60'];
  if (process.env.VERCEL_TOKEN) args.push('-H', `Authorization: Bearer ${process.env.VERCEL_TOKEN}`);
  if (body) args.push('--data-binary', '@-');
  args.push(`https://api.vercel.com${path}${path.includes('?') ? '&' : '?'}teamId=${TEAM}`);
  const out = execFileSync('curl', args, { input: body ? JSON.stringify(body) : undefined, encoding: 'utf8', maxBuffer: 64e6 });
  const i = out.lastIndexOf('\n');
  let json = null;
  try { json = JSON.parse(out.slice(0, i)); } catch { /* not JSON */ }
  return { status: Number(out.slice(i + 1)), json };
}

if (!sha) fail('usage: node scripts/deploy.mjs <40-char sha> [--force] [--dry]');
if (!process.env.VERCEL_TOKEN && !DRY) fail('VERCEL_TOKEN secret is missing: nothing can deploy (GitHub > Settings > Secrets > Actions).');

git('fetch', '-q', 'origin', 'main');
const head = git('rev-parse', 'origin/main');
if (head !== sha) { log(`${sha.slice(0, 7)} is no longer the head of main (${head.slice(0, 7)}); its run deploys. Skipping.`); process.exit(0); }

// The commit production serves now.
const live = vercel('GET', `/v6/deployments?projectId=${PROJECT}&target=production&state=READY&limit=1`);
const liveSha = live.json?.deployments?.[0]?.meta?.githubCommitSha ?? null;
let files = null;
if (liveSha) {
  if (liveSha === sha && !FORCE) { log(`${sha.slice(0, 7)} is already live.`); process.exit(0); }
  try { files = git('diff', '--name-only', liveSha, sha).split('\n').filter(Boolean); } catch { files = null; }
}
const deploy = FORCE || needsDeploy(files);
log(`live ${liveSha?.slice(0, 7) ?? 'unknown'} -> ${sha.slice(0, 7)}: ${files ? `${files.length} file(s) changed` : 'diff unknown'}; ${deploy ? 'deploying' : 'no site change, not deploying'}`);
if (DRY) process.exit(0);

// Migrations first: they are additive, so the old version keeps working until the new one is live.
try {
  log(execFileSync('node', ['scripts/migrate.mjs'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: process.env }).trim());
} catch (e) {
  const out = `${e.stdout ?? ''}${e.stderr ?? ''}`.trim();
  if (e.status === 2) log(`migrations skipped: ${out.split('\n').pop()}`);
  else { console.log(out); fail('a database migration failed, so nothing was deployed. Fix it in a new PR.'); }
}
if (!deploy) process.exit(0);

// Deployments in the last 24 h across the account (the limit is per owner, every state and target counts).
const since = Date.now() - 24 * 3600e3;
const recent = vercel('GET', `/v6/deployments?limit=100&since=${since}`).json?.deployments;
const used = Array.isArray(recent) ? recent.length : null;
log(`deployments in the last 24 h: ${used ?? 'unknown'} of 100`);
if (used !== null && used >= CAP_SKIP && !FORCE) {
  console.log(`::warning::${used} deployments in 24 h (Hobby allows 100): skipped. The next green merge or the scheduled run deploys it.`);
  process.exit(0);
}

const r = vercel('POST', '/v13/deployments?forceNew=1&skipAutoDetectionConfirmation=1', {
  name: 'typecast',
  project: PROJECT,
  target: 'production',
  gitSource: { type: 'github', repoId: REPO_ID, ref: 'main', sha },
});
if (r.status !== 200 || !r.json?.id) fail(`Vercel refused the deployment (HTTP ${r.status}): ${r.json?.error?.message ?? 'no message'}`);
const id = r.json.id;
log(`created ${id}; watching the build`);

for (let i = 0; i < 60; i++) {
  await new Promise((res) => setTimeout(res, 15e3));
  const d = vercel('GET', `/v13/deployments/${id}`).json;
  const state = d?.readyState ?? d?.status;
  if (state === 'READY') { log(`live: https://${d.url}`); process.exit(0); }
  if (state === 'ERROR' || state === 'CANCELED') fail(`build ${state}: production keeps the previous version. Inspect ${id} in Vercel.`);
}
fail(`build ${id} still not ready after 15 min`);
