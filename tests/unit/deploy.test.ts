import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error plain .mjs script helper
import { needsDeploy } from "../../scripts/deploy-lib.mjs";

test("site files deploy", () => {
  assert.equal(needsDeploy(["src/app/page.tsx"]), true);
  assert.equal(needsDeploy(["README.md", "public/sw.js"]), true);
  assert.equal(needsDeploy(["package.json"]), true);
  assert.equal(needsDeploy(["vercel.json"]), true);
});

test("docs, tests, scripts, migrations and process alone do not", () => {
  assert.equal(needsDeploy(["docs/features/x.md", "tests/unit/a.test.ts", "scripts/deploy.mjs"]), false);
  assert.equal(needsDeploy(["supabase/migrations/0015_x.sql", ".github/workflows/ci.yml", "process/rules.json", ".claude/settings.json"]), false);
  assert.equal(needsDeploy([]), false);
});

test("an unknown diff deploys", () => {
  assert.equal(needsDeploy(null), true);
});
