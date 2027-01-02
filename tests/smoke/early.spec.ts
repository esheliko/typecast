import { test, expect, type Page } from "@playwright/test";
import { signIn } from "./auth";
import { configured } from "./seed";

/**
 * "Show what is known first" (CLAUDE.md standing rule): with the server held back, every place that already has its data on the client
 * must show it, and its controls must work, before the server answers. Each test holds the navigation (or API) request that brings the
 * real page and checks what is on screen meanwhile. Read-only: nothing is saved. Uses the SEED rows (The Matrix watched, 5 stars;
 * Breaking Bad watching at S2 E3).
 */
let release: () => void = () => {};

/** Holds every matching request (not prefetches: those must still bring the loading screens) until the test ends. */
async function hold(page: Page, match: (u: URL) => boolean) {
  const gate = new Promise<void>((r) => { release = r; });
  await page.route("**/*", async (route) => {
    const req = route.request();
    if (match(new URL(req.url())) && !req.headers()["next-router-prefetch"]) await gate;
    await route.continue().catch(() => {});
  });
}
const rsc = (path: string) => (u: URL) => u.pathname === path && u.searchParams.has("_rsc");

/** Library, fully loaded, with the tab bar's loading screens prefetched. */
async function library(page: Page) {
  await page.goto("/library");
  await expect(page.locator(".lib-row").first()).toBeVisible({ timeout: 30_000 });
  await page.waitForLoadState("networkidle").catch(() => {});
}

test.describe("show what is known first (server held back)", () => {
  test.skip(!configured(), "no SMOKE_EMAIL/SMOKE_PASSWORD: signed-in behaviour not tested");
  test.setTimeout(90_000);
  test.beforeEach(async ({ page }) => { await signIn(page); });
  test.afterEach(() => release());

  test("Browse: the search box shows and takes typing before Browse's data arrives", async ({ page }) => {
    await library(page);
    await hold(page, rsc("/"));
    await page.locator('a.tab[href="/"]:visible').first().click();
    const box = page.locator('input[type="search"]');
    await expect(box).toBeVisible({ timeout: 5_000 });
    await box.fill("matrix");
    await expect(box).toHaveValue("matrix");
  });

  test("opening the app later: For you is up at once, from the list prepared on the last visit", async ({ page }) => {
    const held = () => page.evaluate(() => JSON.parse(localStorage.getItem("tc.foryou") ?? "{}") as { cur?: { salt: number }; next?: { salt: number; page: { items: { key: string }[] } } });
    await page.goto("/?list=foryou");
    await expect(page.locator('section[aria-label="Browse"] ul.grid a[href^="/title/"]').first()).toBeVisible({ timeout: 30_000 });
    await expect.poll(async () => !!(await held()).next, { timeout: 40_000 }).toBe(true);
    const next = (await held()).next!;
    // More than 10 minutes later (the kept shuffle is gone), and the server gives the browser no list at all.
    await page.context().clearCookies({ name: "tc_fy" });
    await page.route("**/api/browse*", (r) => r.abort());
    await page.goto("/?list=foryou");
    const first = page.locator('section[aria-label="Browse"] ul.grid a[href^="/title/"]').first();
    await expect(first).toBeVisible({ timeout: 15_000 });
    const keys = next.page.items.map((i) => `/title/${i.key.replace(":", "/")}`);
    expect(keys).toContain(await first.getAttribute("href"));
    await expect.poll(async () => (await held()).cur?.salt).toBe(next.salt); // used up: a new one is prepared for the visit after
  });

  test.describe(() => {
    test.use({ serviceWorkers: "block" }); // the service worker would answer /launch.html from its cache, past the route
    test("installed app start: the launch page's search box takes typing, and Browse keeps the text", async ({ page }) => {
      // The launch page leaves for "/" at once, and the browser keeps it up (and typable) while "/" is slow. Here it waits for a call instead,
      // so the test can type into it first.
      await page.context().route("**/launch.html", async (route) => {
        const r = await route.fetch();
        await route.fulfill({ response: r, body: (await r.text()).replace('location.replace("/")', 'window.__go = function () { location.replace("/"); }') });
      });
      await page.goto("/launch.html");
      const box = page.locator('input[type="search"]');
      await expect(box).toBeVisible();
      await box.click();
      await page.keyboard.type("matrix");
      await page.evaluate(() => (window as unknown as { __go: () => void }).__go());
      await page.waitForURL((u) => u.pathname === "/", { timeout: 30_000 });
      await expect(box).toHaveValue("matrix", { timeout: 30_000 });
      await expect(box).toBeFocused();
      await expect(page.locator(".results")).toBeVisible();
    });
  });

  test("title popup: your status and stars show and work before the details arrive", async ({ page }) => {
    await library(page);
    await hold(page, (u) => u.pathname.startsWith("/title/"));
    await page.locator('.lib-row a[href^="/title/movie/603"]').first().click();
    await expect(page.locator(".sh-title", { hasText: "The Matrix" })).toBeVisible({ timeout: 5_000 });
    const card = page.locator('section.mark-card[aria-label="Your list"]');
    await expect(card.locator(".mc-cur")).toContainText("Watched", { timeout: 5_000 });
    await expect(card.getByRole("group", { name: "Your rating" })).toBeVisible();
  });

  test("Stats: the library's numbers show at once", async ({ page }) => {
    await library(page);
    await hold(page, rsc("/library/stats"));
    await page.locator('a[href="/library/stats"]:visible').first().click();
    await expect(page.getByRole("heading", { name: "Stats" })).toBeVisible({ timeout: 5_000 });
    await expect(page.getByText(/Watched, all time/)).toBeVisible();
  });

  test("Now playing: the pill shows the watch's title at once", async ({ page, baseURL }) => {
    const w = { key: "tv:1396", type: "tv", id: 1396, title: "Breaking Bad", year: "2008", poster: null, started: Date.now() - 600_000, runtime: 47, s: 2, e: 4 };
    await page.context().addCookies([{ name: "tc_watch", value: encodeURIComponent(JSON.stringify(w)), url: baseURL! }]);
    await library(page);
    await hold(page, rsc("/watching"));
    await page.locator("a.wlink:visible").first().click();
    await expect(page.locator(".wx-title", { hasText: "Breaking Bad" })).toBeVisible({ timeout: 5_000 });
    await page.context().clearCookies({ name: "tc_watch" });
  });

  test("Episodes: a loading season shows its rows and your ticks", async ({ page }) => {
    await hold(page, (u) => u.pathname === "/api/season");
    await page.goto("/title/tv/1396?full=1");
    const rows = page.locator('ul[aria-label="Loading episodes"] li');
    await expect(rows.first()).toBeAttached({ timeout: 40_000 });
    // Breaking Bad is Watching at S2 E3: the list opens on season 2 with episodes 1-3 ticked.
    await expect(page.locator('ul[aria-label="Loading episodes"] li.ep-seen')).toHaveCount(3);
  });

  test("About panel: the character and their episodes show while the note is still looked up; nothing tappable moves", async ({ page }) => {
    // The server streams a slow note's facts ahead of it. Here the stream is held between the two, which a route cannot do.
    await page.addInitScript(() => {
      const w = window as unknown as { __note: () => void }, real = window.fetch;
      const go = new Promise<void>((r) => { w.__note = r; });
      window.fetch = async (input, init) => {
        if (!String(input).includes("/api/glimpse/infos")) return real(input, init);
        const { qs } = JSON.parse(String(init?.body)) as { qs: string[] };
        const role = { character: "Test Part", show: "Show", summary: null, source: null, short: false, withheld: false, seasons: [1], line: "In 9 episodes", note: null, seasonRows: [],
          episodes: Array.from({ length: 9 }, (_, i) => ({ s: 1, e: i + 1, name: `Part ${i + 1}`, air: "2008-01-20" })) };
        const lines = (x: object) => new TextEncoder().encode(qs.map((_, i) => JSON.stringify({ i, ...x }) + "\n").join(""));
        return new Response(new ReadableStream({
          async start(c) { c.enqueue(lines({ e: 1, v: { role: { ...role, pending: true } } })); await go; c.enqueue(lines({ v: { role: { ...role, summary: "The note." } } })); c.close(); },
        }));
      };
    });
    await page.goto("/title/tv/1396");
    await page.locator(".credits .gl-b").first().click({ timeout: 30_000 });
    const panel = page.locator(".gl");
    await expect(panel.getByText("The character: Test Part")).toBeVisible({ timeout: 10_000 });
    await expect(panel.getByText("Part 8")).toBeAttached();
    await expect(panel.getByText("Reading up on the character")).toBeVisible();
    await expect(panel.getByRole("button", { name: "All 9 episodes" })).toHaveCount(0);
    await page.evaluate(() => (window as unknown as { __note: () => void }).__note());
    await expect(panel.getByText("The note.")).toBeVisible();
    await expect(panel.getByText("Reading up on the character")).toHaveCount(0);
    await expect(panel.getByRole("button", { name: "All 9 episodes" })).toBeAttached();
  });
});
