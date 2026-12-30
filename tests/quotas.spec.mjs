import { expect, test } from "@playwright/test";

for (const path of ["/quotas", "/quotas-classic"]) {
  test(`quota requests validate and display outcomes on ${path}`, async ({ page }) => {
    await page.goto("http://127.0.0.1:3217" + path);
    for (const theme of ["light", "dark"]) {
      const scope = page.locator(`.nf-root[data-theme="${theme}"]`);
      await expect(scope.getByText("Pending", { exact: true })).toBeVisible();
      await expect(scope.getByText("Rejected", { exact: true })).toBeVisible();
      const desired = scope.getByLabel("Desired limit");
      await desired.fill("10");
      await desired.press("Enter");
      await expect(desired).toHaveAttribute("aria-invalid", "true");
      await desired.fill("99");
      await desired.press("Enter");
      await expect(scope.getByRole("alert")).toContainText("could not be submitted");
      // The field is disabled while the request runs, and gets the focus back.
      await expect(desired).toBeFocused();
      await desired.fill("16");
      await desired.press("Enter");
      await expect(scope.getByText("Increase request submitted.")).toBeVisible();
      await expect(scope.locator("li").first()).toHaveCSS("list-style-type", "none");
      const region = scope.getByRole("combobox", { name: "Region or scope" });
      await region.focus();
      await page.keyboard.press("ArrowDown");
      await expect(scope.getByText("Approved", { exact: true })).toBeVisible();
      await expect(scope.getByRole("button", { name: "Request increase" })).toHaveCount(0);
    }
  });
}
