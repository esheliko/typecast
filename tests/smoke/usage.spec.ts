import { test, expect, type Page } from "@playwright/test";
import { signIn } from "./auth";
import { configured } from "./seed";

/** Usage log (docs/features/usage-log.md). The server runs with USAGE_LOG=test: this account's browser collects, nothing is stored. */
type Sent = { visit: string; events: ({ e: string } & Record<string, unknown>)[] };

/** Leave the app (the page is told it went to the background) and read what it sent. */
async function leave(page: Page): Promise<Sent[]> {
  return page.evaluate(async () => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    const w = window as unknown as { __sent: Blob[] };
    const all = await Promise.all(w.__sent.splice(0).map((b) => b.text()));
    return all.map((s) => JSON.parse(s));
  });
}

test.describe("usage log", () => {
  test.skip(!configured(), "no SMOKE_EMAIL/SMOKE_PASSWORD: signed-in behaviour not tested");
  test.setTimeout(90_000);

  test("leaving the app sends one batch: the opening, and a search with what was shown and tapped", async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __sent: Blob[] };
      w.__sent = [];
      navigator.sendBeacon = (_u, b) => { w.__sent.push(b as Blob); return true; };
    });
    await signIn(page);
    await page.goto("/");
    await page.locator('input[type="search"]').first().fill("the matrix");
    const first = page.locator("[data-top] a[href]").first();
    await expect(first).toBeVisible({ timeout: 30_000 });
    const href = (await first.getAttribute("href"))!;
    await first.click();
    await expect(page.locator('[role="dialog"]').first()).toBeVisible({ timeout: 30_000 });

    const sent = await leave(page);
    expect(sent).toHaveLength(1);
    const ev = sent[0].events;
    expect(ev.filter((e) => e.e === "open")).toHaveLength(1);
    const searches = ev.filter((e) => e.e === "search");
    expect(searches).toHaveLength(1);
    expect(searches[0]).toMatchObject({ where: "main", q: "the matrix", taps: [{ to: href.slice(1).split("?")[0], i: 0 }] });
    expect((searches[0].shown as string[][])[0][0]).toBe("Top result");
    expect((searches[0].shown as string[][])[0][2]).toContain("Matrix");
    expect(await leave(page)).toHaveLength(0); // nothing new: nothing sent

    await page.goto("/setup");
    await expect(page.getByText("Typecast keeps a usage log")).toBeVisible({ timeout: 30_000 }); // everyone is logged, so everyone is told

    const post = (data: unknown) => page.request.post("/api/usage", { data });
    expect((await post(sent[0])).status()).toBe(204);
    expect((await post({ visit: "x", events: 1 })).status()).toBe(400);
  });
});
