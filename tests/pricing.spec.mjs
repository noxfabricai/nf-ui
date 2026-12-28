import { expect, test } from "@playwright/test";

for (const path of ["/pricing", "/pricing-classic"]) {
  test(`pricing estimates reject stale quotes and surface failures on ${path}`, async ({ page }) => {
    await page.goto("http://127.0.0.1:3217" + path);
    for (const theme of ["light", "dark"]) {
      const calculator = page.locator(`.nf-root[data-theme="${theme}"]`).filter({
        has: page.getByRole("table", { name: "Unit rates" }),
      });
      await expect(calculator.getByText("$29.20")).toBeVisible();
      const scope = page.locator(`.nf-root[data-theme="${theme}"]`);
      const choice = scope.getByRole("combobox", { name: "Configuration" });
      await choice.focus();
      await page.keyboard.press("ArrowDown");
      await choice.selectOption("archive");
      await expect(scope.getByText("Pricing is unavailable for this configuration.")).toBeVisible();
      await expect(scope.getByRole("table", { name: "Unit rates" })).toHaveCount(0);
      await choice.selectOption("offline");
      await expect(scope.getByRole("alert")).toContainText("could not be calculated");
      await scope.getByRole("button", { name: "Retry estimate" }).click();
      await expect(scope.getByRole("alert")).toBeVisible();
      await choice.selectOption("small");
      await expect(scope.getByText("$29.20")).toBeVisible();
      await expect(scope.getByText(/Prices checked/)).toBeVisible();
    }
  });
}
