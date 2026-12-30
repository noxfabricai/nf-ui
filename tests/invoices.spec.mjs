import { expect, test } from "@playwright/test";

for (const path of ["/invoices", "/invoices-classic"]) {
  test(`invoice filters, breakdown and statement failures work on ${path}`, async ({ page }) => {
    await page.goto("http://127.0.0.1:3217" + path);
    for (const theme of ["light", "dark"]) {
      const scope = page.locator(`.nf-root[data-theme="${theme}"]`);
      await expect(scope.getByText("$126.50")).toBeVisible();
      const period = scope.getByRole("combobox", { name: "Billing period" });
      await period.focus();
      await page.keyboard.press("ArrowDown");
      await expect(scope.locator("strong").getByText("€66.00")).toBeVisible();
      await expect(scope.getByText("The statement is unavailable.")).toBeVisible();
      await expect(scope.getByText("$126.50")).toHaveCount(0);
      await period.selectOption("dec");
      await scope.getByText("Charge breakdown").focus();
      await page.keyboard.press("Enter");
      await expect(scope.getByText("-$10.00")).toBeVisible();
      await expect(scope.getByText("$6.50")).toBeVisible();
      const download = scope.getByRole("button", { name: "Download statement for invoice INV-213" });
      await download.click();
      await expect(scope.getByRole("alert")).toContainText("could not be downloaded");
      await expect(download).toBeFocused();
    }
  });
}
