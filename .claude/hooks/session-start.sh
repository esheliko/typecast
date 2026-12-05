#!/usr/bin/env bash
# Session start: remind Claude of the standing rules (branch + PR) and flag a stale checkout.
HOOKDIR="$(cd "$(dirname "$0")" && pwd)"
cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/../..}" 2>/dev/null || exit 0
git fetch -q origin main 2>/dev/null
branch=$(git rev-parse --abbrev-ref HEAD 2>/dev/null)
behind=$(git rev-list --count HEAD..origin/main 2>/dev/null || echo "?")
cat "$HOOKDIR/rules-session.txt" 2>/dev/null  # generated from process/rules.json (npm run rules:build)
# Lessons from past mistakes (rule `learn`): print only the active ones, so every session starts with them.
[ -f LESSONS.md ] && sed -n '/^## Active/,/^## /{/^## Graduated/d;p}' LESSONS.md
if [ "$branch" = "main" ]; then
  echo "NOTE: you are on main. Do not commit here: create a topic branch first: git fetch origin main && git checkout -B <topic> origin/main"
elif [ "$behind" != "0" ]; then
  echo "NOTE: this branch is $behind commit(s) behind origin/main. If it holds no work yet, restart it: git fetch origin main && git checkout -B <topic> origin/main; otherwise rebase onto origin/main before opening the PR."
fi
# Smoke credentials: say plainly what this session has, so nobody claims they are "saved" when they are not. Names only, never values.
missing=""
for v in SMOKE_EMAIL SMOKE_PASSWORD NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_ANON_KEY TMDB_TOKEN; do [ -z "${!v}" ] && missing="$missing $v"; done
if [ -n "$missing" ]; then
  echo "SMOKE ENV: missing in this session:$missing. 'npm run smoke' cannot sign in until they are set (CI has its own repo secrets). Do not say they are saved; see CLAUDE.md 'Smoke credentials'."
else
  echo "SMOKE ENV: all smoke variables are set; 'npm run smoke' can run here."
fi
exit 0
