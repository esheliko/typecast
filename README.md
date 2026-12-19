# Typecast

Find out where you know actors from, keep a list of what you watch, and see where to stream it.

Next.js 16 (App Router) on Vercel, Supabase for the database and password sign-in, TMDB for film and TV data. It installs on a phone as an app (PWA).

```
src/app            pages, API routes and server actions
src/lib/tmdb.ts    TMDB client (server only, the token never reaches the browser)
src/lib/enrich.ts  "where do I know them from": exact matching of cast credits against your library
src/lib/connect.ts shared titles between two actors (or co-stars linking them), shared cast between two titles, your regulars
src/components/cast  the Browse tab: browse grid with one-tap Watched / To watch, and Connections
src/lib/answer.ts  Watching now: answers questions mid-watch from TMDB, Wikipedia and your library (no AI)
src/lib/library.ts reads your library and settings from Supabase
supabase/migrations/0001_init.sql   tables and row-level security
supabase/migrations/0002_priority.sql   "Some day" / "Must watch" level for To watch titles
supabase/migrations/0004_detail_order.sql   your chosen order of title-page details (director, composer, cast…)
artifact.html      the earlier single-file claude.ai artifact (not part of the site)
```

## Set up

### 1. TMDB
Create a free account at themoviedb.org, then request an API key under Settings, then API. Copy the **API Read Access Token**.

### 2. Supabase
1. Create a project at supabase.com and run `supabase/migrations/0001_init.sql` in the SQL editor.
2. Under Authentication, then Sign In / Providers, turn off **Allow new users to sign up**. Typecast is private: accounts are created by you.
3. Under Authentication, then Users, choose **Add user**, **Create new user**, enter an email and password, and tick **Auto Confirm User**. Repeat for anyone you want to invite.
4. Under Authentication, then URL Configuration, set Site URL to your Vercel URL.
5. Under Project Settings, then API, copy the Project URL and the publishable key.

### 3. Vercel
1. Push this repo to GitHub, then Add New, Project, in Vercel and import it.
2. Add these environment variables:

| Name | Value |
|---|---|
| `TMDB_TOKEN` | the TMDB read access token |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable (anon) key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role (secret) key. Server-only; needed for user management on the Setup page. Never expose it to the browser. |
| `ADMIN_EMAIL` | the one account allowed to manage users. If unset, a built-in owner email is used and a warning is logged once per server instance. |
| `TMDB_LANGUAGE` | optional, for example `de-DE` |
| `SERPER_API_KEY`, `SERPER_API_KEY_2` | optional: serper.dev keys for inline Google Images results in the Glimpse panel (the second is used when the first is out of credits). Without them the panel uses TMDB and Wikimedia Commons |
| `OPENWEBNINJA_API_KEY` | optional: OpenWeb Ninja key for image results in the Glimpse panel, used after Serper (not for the Then photo) and before the free TMDB/Commons sources |

3. Deploy. Open the site on your phone and install it: iPhone, Safari, Share, Add to Home Screen. Android, Chrome menu, Install app.
4. In Typecast open Setup and choose your country and streaming services.

### Local development
```bash
cp .env.example .env.local   # fill in the values
npm install
npm run dev
```

Or open the repo in a GitHub Codespace: it installs dependencies, runs `npm run dev` and opens the app on the forwarded port. Add `TMDB_TOKEN`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as Codespaces secrets for the repo (GitHub, Settings, Codespaces) or in `.env.local`.

### Contributing
Nobody pushes to `main` directly. Every change is a short-lived branch plus ONE pull request against `main`: run `npm run lint && npm run typecheck && npm test`, push the branch once, wait for the `verify` check on the PR to go green, then squash-merge. Once `verify` passes on `main`, `.github/workflows/deploy.yml` applies migrations and deploys to Vercel; do not deploy by hand. Full rules: `CLAUDE.md` (standing rule at the top) and `DEPLOYING.md`.

## Credits
This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability data is provided by JustWatch.
