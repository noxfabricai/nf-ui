import { expect, test } from "@playwright/test";
import { installContrast, setTheme } from "./contrast.mjs";

const next = "http://127.0.0.1:3217";
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
  await page.clock.install({ time: new Date("2026-12-28T14:00:00Z") });
});
const parts = (page) => {
  const region = page.getByRole("region", { name: "Session", exact: true });
  return {
    region,
    news: region.locator(":scope > [aria-live]"),
    banner: region.getByRole("group"),
    dialog: page.getByRole("dialog"),
    draft: page.getByRole("textbox", { name: "Description" }),
    fail: page.getByRole("checkbox", { name: "Simulate request failure" }),
  };
};
/** Records each text of the live region. */
const recordNews = (news) =>
  news.evaluate((node) => {
    window.news = [];
    new MutationObserver(() => window.news.push(node.textContent)).observe(
      node,
      { childList: true, characterData: true, subtree: true },
    );
  });

for (const [route, zone] of [
  ["/session", "09:05 EST"],
  ["/session-classic", "14:05 UTC"],
]) {
  test("warn once, fail, extend and expire on " + route, async ({ page }) => {
    await page.goto(next + route, { waitUntil: "networkidle" });
    const { region, news, banner, dialog, draft, fail } = parts(page);
    await recordNews(news);
    await button(page, "Expire in 5 minutes").press("Enter");
    await expect(banner).toContainText("Your session is about to expire");
    await expect(banner).toContainText("Ends at " + zone);
    await expect(region.getByRole("timer")).toHaveText("5 minutes left");
    await draft.fill("A private draft");
    await expect(banner).toContainText("unsaved changes");
    // The countdown moves on, but only the start of the warning is announced.
    await page.clock.fastForward(150000);
    await expect(region.getByRole("timer")).toHaveText("3 minutes left");
    await page.clock.fastForward(120000);
    await expect(region.getByRole("timer")).toHaveText("30 seconds left");
    expect(await page.evaluate(() => window.news)).toEqual([
      "Your session is about to expire. 5 minutes left. Find the options in the region Session.",
    ]);
    await expect(draft).toBeFocused();

    // A failed renewal gives the focus back to its button.
    await fail.check();
    await draft.focus();
    const renew = button(banner, "Stay signed in");
    await renew.focus();
    await renew.press("Enter");
    await expect(renew).toBeDisabled();
    await page.clock.runFor(700);
    await expect(banner.getByRole("alert")).toContainText(
      "could not be extended",
    );
    await expect(renew).toBeFocused();
    await fail.uncheck();
    await draft.focus();
    await renew.focus();
    await renew.press("Enter");
    await page.clock.runFor(700);
    await expect(banner).toHaveCount(0);
    await expect(draft).toBeFocused();
    await expect(news).toHaveText("Your session was extended.");

    // The next expiry warns again, and then opens the dialog.
    await page.clock.fastForward(56 * 60000);
    await expect(news).toContainText("about to expire");
    await draft.focus();
    await page.clock.fastForward(5 * 60000);
    await expect(dialog).toHaveAccessibleName("Your session has expired");
    await expect(dialog).toContainText("Account: maya@acme.example");
    await expect(button(dialog, "Not now")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(banner).toContainText("Your session has expired");
    await expect(draft).toBeFocused();
    await expect(draft).toHaveValue("A private draft");
    await button(banner, "Sign in again").press("Enter");
    await page.clock.runFor(700);
    await expect(banner).toHaveCount(0);
    await expect(news).toHaveText("You are signed in again.");
    await expect(draft).toHaveValue("A private draft");
    // Nothing was written to the browser.
    expect(
      await page.evaluate(() => [
        localStorage.length,
        sessionStorage.length,
        document.cookie,
      ]),
    ).toEqual([0, 0, ""]);
  });

  test("reauthenticate and sign out on " + route, async ({ page }) => {
    await page.goto(next + route, { waitUntil: "networkidle" });
    const { news, banner, dialog, fail } = parts(page);
    const rotate = button(page, "Rotate signing key");
    await rotate.press("Enter");
    await expect(dialog).toHaveAccessibleName("Confirm that it is you");
    await expect(dialog).toHaveAccessibleDescription(/Rotating the signing key/);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(banner).toHaveCount(0);
    await expect(rotate).toBeFocused();
    await expect(page.getByText("was rotated")).toHaveCount(0);

    await fail.check();
    await rotate.press("Enter");
    const verify = button(dialog, "Verify identity");
    await verify.press("Enter");
    await expect(verify).toBeDisabled();
    await page.clock.runFor(700);
    await expect(dialog.getByRole("alert")).toContainText("not completed");
    await expect(verify).toBeFocused();
    await page.keyboard.press("Escape");
    await fail.uncheck();
    await rotate.press("Enter");
    await verify.press("Enter");
    await page.clock.runFor(700);
    await expect(dialog).toHaveCount(0);
    await expect(rotate).toBeFocused();
    await expect(page.getByText("The signing key was rotated.")).toBeVisible();

    await button(page, "Expire in 5 minutes").press("Enter");
    await button(banner, "Sign out").press("Enter");
    await page.clock.runFor(700);
    await expect(dialog).toHaveAccessibleName("You are signed out");
    await button(dialog, "Sign in again").press("Enter");
    await page.clock.runFor(700);
    await expect(dialog).toHaveCount(0);
    await expect(news).toHaveText("You are signed in again.");
  });
}

test("the warning reaches people who work in another modal", async ({
  page,
}) => {
  await page.goto(next + "/session", { waitUntil: "networkidle" });
  const { banner } = parts(page);
  await button(page, "Expire in 5 minutes").press("Enter");
  await button(banner, "Stay signed in").press("Enter");
  await page.clock.runFor(700);
  await expect(banner).toHaveCount(0);
  await button(page, "Add note").press("Enter");
  const note = page.getByRole("textbox", { name: "Note" });
  await note.fill("Half a thought");
  await page.clock.fastForward(56 * 60000);
  const warning = page.getByRole("dialog", {
    name: "Your session is about to expire",
  });
  await expect(button(warning, "Not now")).toBeFocused();
  await expect(warning.getByRole("timer")).toBeVisible();
  // The changing countdown is not part of the description.
  await expect(warning).not.toHaveAccessibleDescription(/left/);
  await button(warning, "Stay signed in").press("Enter");
  await page.clock.runFor(700);
  await expect(warning).toHaveCount(0);
  await expect(note).toBeFocused();
  await expect(note).toHaveValue("Half a thought");
  await expect(banner).toHaveCount(0);
});

for (const theme of ["light", "dark"])
  test(`session prompts stay readable at 375px in ${theme}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/docs/reference.html#SessionGuard");
    const preview = page.locator("#SessionGuard .preview");
    await setTheme(page, theme);
    await installContrast(page);
    const check = async (scope) => {
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(375);
      const ratios = await scope
        .locator(":is(strong, h2, div, time, span, button)")
        .evaluateAll((nodes) =>
          nodes
            .filter((n) => n.textContent.trim())
            .map((n) => [
              n.textContent,
              window.contrast(getComputedStyle(n).color, n),
            ]),
        );
      expect(ratios.length).toBeGreaterThan(4);
      expect(ratios.filter(([, ratio]) => ratio < 4.5)).toEqual([]);
    };
    await button(preview, "Expire in 5 minutes").click();
    await check(preview.locator(".nf-session"));
    await button(preview, "Expire now").click();
    await check(preview.getByRole("dialog"));
  });
