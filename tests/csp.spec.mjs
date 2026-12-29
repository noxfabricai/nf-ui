import { expect, test } from "@playwright/test";

test("docs stay navigable and component previews render with strict CSP", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/docs/reference.html", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      headers: {
        ...response.headers(),
        "content-security-policy":
          "default-src 'self'; script-src 'self'; style-src 'self'; style-src-attr 'none'; img-src 'self' data:; object-src 'none'; base-uri 'none'",
      },
    });
  });

  const response = await page.goto("/docs/reference.html");
  expect(response.headers()["content-security-policy"]).toContain("style-src-attr 'none'");
  for (const name of ["DataTable", "ChartPanel", "ResourceTree", "TraceWaterfall"]) {
    const section = page.locator(`[id="${name}"]`);
    await expect(section).toBeVisible();
  }
  await expect(page.locator(".nf-grid table").first()).toBeVisible();
  await expect(page.locator(".nf-chart svg").first()).toBeVisible();
  await expect(page.getByRole("tree").first()).toBeVisible();
  await expect(page.locator(".nf-track").first()).toBeVisible();
  // The grid takes its sizes from the stylesheet, so they apply here too.
  await expect(
    page.locator('#DashboardBuilder [data-widget="storage"]'),
  ).toHaveCSS("grid-column", "span 6");
  expect(errors).toEqual([]);
});
