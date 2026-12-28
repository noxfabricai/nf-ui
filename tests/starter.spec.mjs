import { test, expect } from "@playwright/test";

const open = (page) => page.goto("/docs/starter/");

test.beforeEach(({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});

test("controls are labelled and the theme and density selections apply", async ({
  page,
}) => {
  await open(page);
  for (const name of ["Data source", "Search", "Region", "Theme", "Density"])
    await expect(page.getByLabel(name)).toBeVisible();
  await expect(page.locator('[data-theme="system"]')).toBeVisible();
  await expect(page.locator('[data-density="comfortable"]')).toBeVisible();
  await page.getByLabel("Theme").selectOption("dark");
  await expect(page.locator('[data-theme="dark"]')).toBeVisible();
  await page.getByLabel("Density").selectOption("compact");
  await expect(page.locator('[data-density="compact"]')).toBeVisible();
});

test("the keyboard opens the dialog, Enter submits and Escape closes it", async ({
  page,
}) => {
  await open(page);
  const create = page.getByRole("button", { name: "Create resource" });
  await create.focus();
  await expect(create).toBeFocused();
  await page.keyboard.press("Enter");
  const dialog = page.locator("dialog.nf-dialog");
  await expect(dialog).toBeVisible();
  await page.getByLabel("Name").fill("keyboard-vm");
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(
    page.getByText("Created keyboard-vm in us-east-1."),
  ).toBeVisible();
  await expect(create).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(create).toBeFocused();
});

test("the failure path recovers, and the empty and synthetic fixtures render", async ({
  page,
}) => {
  await open(page);
  await expect(page.getByText("edge-proxy-1")).toBeVisible();
  const source = page.getByLabel("Data source");
  await source.selectOption("error");
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Could not load resources");
  await expect(alert).toContainText("The resource service could not be reached.");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(alert).toBeVisible();
  await source.selectOption("empty");
  await expect(page.getByText("No resources to show")).toBeVisible();
  await source.selectOption("synthetic");
  await expect(page.getByText("edge-proxy-1")).toBeVisible();
});

test("a resource created from the empty or error fixture stays in the list", async ({
  page,
}) => {
  await open(page);
  const source = page.getByLabel("Data source");
  const dialog = page.locator("dialog.nf-dialog");
  const table = page.getByTestId("resource-table");

  await source.selectOption("empty");
  await expect(page.getByText("No resources to show")).toBeVisible();
  await page.getByRole("button", { name: "Create resource" }).click();
  await page.getByLabel("Name").fill("empty-created");
  await dialog.getByRole("button", { name: "Create resource" }).click();
  await expect(
    page.getByText("Created empty-created in us-east-1."),
  ).toBeVisible();
  await expect(table.getByText("empty-created", { exact: true })).toBeVisible();

  await source.selectOption("error");
  await expect(page.getByRole("alert")).toContainText("Could not load resources");
  await page.getByRole("button", { name: "Create resource" }).click();
  await page.getByLabel("Name").fill("error-created");
  await dialog.getByRole("button", { name: "Create resource" }).click();
  await expect(
    page.getByText("Created error-created in us-east-1."),
  ).toBeVisible();
  await expect(table.getByText("error-created", { exact: true })).toBeVisible();
});
