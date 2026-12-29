import { test, expect } from "@playwright/test";
import catalog from "../packages/ui/components.json" with { type: "json" };

test("the docs show the size of every component and of the stylesheet", async ({
  page,
}) => {
  await page.goto("/docs/reference.html");
  const section = page.locator("#Bundle-size");
  const table = section.getByRole("table", { name: "Component sizes" });
  await expect(table.locator("tbody tr")).toHaveCount(
    catalog.components.length,
  );
  await expect(section).toContainText(/stylesheet once.*\d+\.\d kB with gzip/);
  await expect(page.locator("#Button")).toContainText(
    /Adds 0\.\d kB with gzip/,
  );
});
