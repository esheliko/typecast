// Pure helpers for scripts/deploy.mjs (unit tested in tests/unit/deploy.test.ts).

// Files that never change what production serves: a diff made only of these needs no deployment.
export const NO_DEPLOY = /^(.*\.md|\.claude\/.*|\.github\/.*|artifact\.html|supabase\/.*|docs\/.*|scripts\/.*|tests\/.*|process\/.*|playwright\.config\.ts|\.gitignore|\.env\.example)$/;

/** True when any changed file can change the site. An unknown diff (null) always deploys. */
export function needsDeploy(files, noDeploy = NO_DEPLOY) {
  if (!Array.isArray(files)) return true;
  return files.some((f) => f && !noDeploy.test(f));
}
