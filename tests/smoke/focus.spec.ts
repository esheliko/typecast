import { test, expect, type Locator } from "@playwright/test";
import { signIn } from "./auth";
import { configured } from "./seed";

/** Focus rings on the small menus: none after a tap or a pick on a touch screen, exactly one (on the pill) for the keyboard. */
const rings = (menu: Locator) => menu.evaluate((el) => {
  const drawn = (e: Element | null) => {
    if (!e) return 0;
    const c = getComputedStyle(e);
    return (c.outlineStyle !== "none" ? 1 : 0) + (c.boxShadow !== "none" ? 1 : 0);
  };
  return { menu: drawn(el), pill: drawn(el.parentElement) };
});

test.describe("focus rings (phone)", () => {
  test.skip(!configured(), "no SMOKE_EMAIL/SMOKE_PASSWORD: signed-in pages not tested");
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("Library menus: no ring after a tap or a pick, one ring by keyboard", async ({ page }) => {
    await signIn(page);
    await page.goto("/library");
    const upnext = page.getByRole("region", { name: "Watch next" });
    await expect(upnext).toBeVisible();
    const open = upnext.getByRole("button", { name: /^Watch next, \d+\. Show$/ });
    if (await open.count()) await open.click();

    for (const menu of [upnext.getByLabel("Show picks from").locator("visible=true"), page.getByLabel("Sort library")]) {
      await menu.tap();
      await expect(menu).toBeFocused();
      await expect.poll(() => rings(menu), "after a tap").toEqual({ menu: 0, pill: 0 });
      const was = await menu.inputValue();
      await menu.selectOption({ index: 1 });
      await expect(menu).toBeFocused();
      await expect.poll(() => rings(menu), "after a pick").toEqual({ menu: 0, pill: 0 });
      await menu.selectOption(was);
      // Away and back with Tab, as with a keyboard attached to the phone (Escape first: the open picker would swallow the Tab).
      await page.keyboard.press("Escape");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Shift+Tab");
      await expect(menu).toBeFocused();
      await expect.poll(() => rings(menu), "by keyboard").toEqual({ menu: 0, pill: 1 });
    }
  });
});
