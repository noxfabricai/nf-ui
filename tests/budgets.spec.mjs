import { expect, test } from "@playwright/test";

for (const path of ["/budgets", "/budgets-classic"]) {
  test(`budget rules validate and preview delivery on ${path}`, async ({ page }) => {
    await page.goto("http://127.0.0.1:3217" + path);
    for (const theme of ["light", "dark"]) {
      const scope = page.locator(`.nf-root[data-theme="${theme}"]`);
      await expect(scope.getByText("$510.00")).toBeVisible();
      await expect(scope.getByText("$930.00")).toBeVisible();
      const figures = await scope
        .locator("[data-nf-part=metric]")
        .evaluateAll((all) => all.map((el) => el.getBoundingClientRect()).map(({ left, right }) => ({ left, right })));
      expect(figures).toHaveLength(3);
      for (const [i, { left }] of figures.slice(1).entries())
        // Firefox places boxes at fractions of a pixel.
        expect(Math.round(left - figures[i].right)).toBeGreaterThanOrEqual(16);
      const threshold = scope.getByLabel("Alert threshold");
      await threshold.fill("110");
      await threshold.press("Enter");
      await expect(threshold).toHaveAttribute("aria-invalid", "true");
      await threshold.fill("80");
      await scope.getByRole("combobox", { name: "Notification delivery" }).selectOption("daily");
      await expect(scope.getByText(/next daily digest/)).toBeVisible();
      const recipients = scope.getByLabel("Alert recipients");
      await recipients.fill("invalid");
      await scope.getByRole("button", { name: "Save alert rule" }).click();
      await expect(recipients).toBeFocused();
      await expect(recipients).toHaveAttribute("aria-invalid", "true");
      await recipients.fill("fail@example.com");
      await recipients.press("Enter");
      await expect(scope.getByRole("alert")).toContainText("could not be saved");
      await expect(recipients).toBeFocused();
      await recipients.fill("ops@example.com, finance@example.com");
      await recipients.press("Enter");
      await expect(scope.getByRole("status")).toContainText("rule saved");
    }
  });
}
