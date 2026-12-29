import { expect, test } from "@playwright/test";
import { installContrast, setTheme } from "./contrast.mjs";

const next = "http://127.0.0.1:3217";
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
});

for (const [route, zone] of [
  ["/announcements", "EST"],
  ["/announcements-classic", "UTC"],
])
  test(
    "dismiss, fail and expire with the keyboard on " + route,
    async ({ page }) => {
      await page.goto(next + route, { waitUntil: "networkidle" });
      const region = page.getByRole("region", {
        name: "Service announcements",
      });
      const banners = region.getByRole("group");
      const news = region.locator(":scope > [aria-live]");
      const incident = region.getByRole("group", {
        name: "Delayed webhook deliveries",
      });
      const dismiss = button(region, "Dismiss: Delayed webhook deliveries");
      // Two copies of the incident make one banner.
      await expect(banners).toHaveCount(3);
      await expect(incident).toContainText("US East, Europe West");
      await expect(incident).toContainText("Major impact");
      await expect(
        region.getByRole("group", { name: "Database upgrade" }),
      ).toContainText(zone);
      await expect(news).toBeEmpty();

      const fail = page.getByRole("checkbox", {
        name: "Simulate dismissal failure",
      });
      await fail.press("Space");
      await dismiss.press("Enter");
      await expect(incident.getByRole("alert")).toContainText(
        "could not be dismissed",
      );
      await expect(dismiss).toBeFocused();
      await fail.press("Space");
      await dismiss.press("Enter");
      await expect(incident).toHaveCount(0);
      await expect(region).toBeFocused();
      await expect(news).toHaveText("Dismissed: Delayed webhook deliveries");
      await page.keyboard.press("Tab");
      await expect(
        region.getByRole("link", { name: "View status: Database upgrade" }),
      ).toBeFocused();

      // A new severity brings it back, and the old dismissal is gone for good.
      const escalate = page.getByRole("checkbox", {
        name: "Escalate the incident",
      });
      await escalate.press("Space");
      await expect(incident).toContainText("Critical impact");
      await expect(incident).toContainText("Asia Pacific");
      await expect(news).toHaveText(
        "Delayed webhook deliveries. Critical impact. Identified.",
      );
      await expect(escalate).toBeFocused();
      await escalate.press("Space");
      await expect(incident).toContainText("Major impact");

      await page
        .getByRole("checkbox", { name: "Simulate refresh failure" })
        .press("Space");
      await expect(region.getByRole("alert")).toContainText("last known");
      await expect(banners).toHaveCount(3);
      await button(region, "Retry").press("Enter");
      await expect(region.getByRole("alert")).toHaveCount(0);
    },
  );

for (const theme of ["light", "dark"])
  test(`banners stay readable at 375px in ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/docs/reference.html#ServiceAnnouncements");
    const preview = page.locator("#ServiceAnnouncements .preview");
    await preview.scrollIntoViewIfNeeded();
    await setTheme(page, theme);
    await installContrast(page);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(375);
    const ratios = await preview
      .locator(".nf-announcement :is(strong, span, li, dt, dd, a, button)")
      .evaluateAll((nodes) =>
        nodes
          .filter((n) => n.textContent.trim())
          .map((n) => [
            n.textContent,
            window.contrast(getComputedStyle(n).color, n),
          ]),
      );
    expect(ratios.length).toBeGreaterThan(30);
    expect(ratios.filter(([, ratio]) => ratio < 4.5)).toEqual([]);
  });
