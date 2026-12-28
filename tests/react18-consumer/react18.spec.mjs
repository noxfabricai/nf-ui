import { test, expect } from "@playwright/test";

test("packed UI hydrates and handles a form, dialog, table and chart on React 18", async ({ page }) => {
  const failures = [];
  page.on("pageerror", (error) => failures.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(message.text());
  });
  await page.goto("/");
  await expect(page.getByRole("status").filter({ hasText: "Refs ready" })).toHaveText("Refs ready");
  await expect(page.getByRole("table", { name: "Resources" })).toContainText("edge-1");
  await expect(page.getByText("Request rate")).toBeVisible();
  await page.getByRole("textbox", { name: "Filter resources" }).fill("edge-2");
  await expect(page.getByRole("table", { name: "Resources" })).not.toContainText("edge-1");
  await expect(page.getByRole("table", { name: "Resources" })).toContainText("edge-2");
  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect(page.getByRole("dialog", { name: "React 18 dialog" })).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(failures).toEqual([]);
});
