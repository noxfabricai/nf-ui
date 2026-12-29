import { test, expect } from "@playwright/test";
const button = (p, name) => p.getByRole("button", { name, exact: true });
const link = (p, name) => p.getByRole("link", { name, exact: true });
const docs = async (page, id) => {
  await page.goto("/docs/reference.html#" + id);
  const el = page.locator("#" + id + " .preview");
  await el.scrollIntoViewIfNeeded();
  return el;
};
test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
});
test("console selection across pages, keyboard resize, column pin and preview focus", async ({
  page,
}) => {
  await page.goto("/");
  const checks = page.locator("tbody input");
  await checks.first().check();
  await link(page, "Next page").click();
  await checks.first().check();
  await expect(page.getByLabel("Action scope")).toContainText("2 selected");
  await link(page, "Previous page").click();
  await expect(checks.first()).toBeChecked();
  await button(page, "Pin Subject").click();
  await expect(page.locator("th").nth(1)).toContainText("Subject");
  const width = page.getByLabel("Resize Subject");
  await width.press("ArrowRight");
  await expect(width).toHaveValue("221");
  const preview = page.locator("button[data-preview]").first();
  await preview.click();
  const divider = page.getByRole("separator");
  await divider.press("ArrowLeft");
  await expect(divider).toHaveAttribute("aria-valuenow", "436");
  await button(page, "Close preview").click();
  await expect(preview).toBeFocused();
  await page.reload();
  await preview.click();
  await expect(divider).toHaveAttribute("aria-valuenow", "436");
  await link(page, "Inspect").click();
  await expect(page.locator(".inspect")).toBeVisible();
});
test("saved views preserve URL state, user columns and history", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Search emails").fill("status:Failed");
  await button(page, "Columns").click();
  await page.getByLabel("Subject", { exact: true }).uncheck();
  await page.keyboard.press("Escape");
  await link(page, "Next page").click();
  await page.getByRole("main").getByText("Save view").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("View name").fill("Failures");
  await button(dialog, "Save view").click();
  await dialog.getByLabel("Saved views").selectOption({ label: "Failures" });
  await dialog.getByLabel("View name").fill("Service failures");
  await button(dialog, "Rename").click();
  await page.keyboard.press("Escape");
  await link(page, "Email logs").click();
  await button(page, "Service failures").click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.locator("th")).toHaveCount(6);
  await page.goBack();
  await expect(page.getByLabel("Search emails")).toHaveValue("");
  await page.goForward();
  await expect(page.getByLabel("Search emails")).toHaveValue("status:Failed");
  await page.getByRole("main").getByText("Save view").click();
  await dialog
    .getByLabel("Saved views")
    .selectOption({ label: "Service failures" });
  await button(dialog, "Remove").click();
  await expect(dialog.getByLabel("Saved views")).not.toContainText(
    "Service failures",
  );
});
test("visual filters round-trip and reject invalid drafts", async ({
  page,
}) => {
  const el = await docs(page, "FilterBuilder");
  const input = el.getByLabel("Filter query");
  await input.fill('region:"New York" AND (count>3 OR active=true)');
  await button(el, "Visual").click();
  await expect(el.locator("fieldset")).toHaveCount(2);
  await button(el, "Query").click();
  await button(el, "Apply filter").click();
  await expect(el.locator("code")).toContainText("New York");
  await input.fill("count:abc");
  await button(el, "Apply filter").click();
  await expect(el.getByRole("alert")).toContainText("character");
  await expect(el.locator("code")).toContainText("New York");
});
test("virtualized offsets, fallback, empty and error states", async ({
  page,
}) => {
  const el = await docs(page, "DataTable");
  const grid = el.locator(".nf-grid").first();
  await expect(grid.locator("tbody tr[aria-rowindex]")).toHaveCount(20);
  await grid
    .locator(".nf-overflow")
    .evaluate((node) => (node.scrollTop = 5000));
  await expect(el.getByText("worker-100", { exact: true })).toBeVisible();
  await button(el, "Use paged table").click();
  await expect(grid.locator("tbody tr")).toHaveCount(5);
  const sort = grid.getByRole("button", { name: "Worker", exact: true });
  await sort.click();
  await sort.click();
  await expect(sort).toHaveAccessibleName("Worker");
  await expect(
    grid.getByText("Sorted by Worker, descending", { exact: true }),
  ).toBeAttached();
  await button(el, "Error").click();
  await expect(grid.locator("[aria-live]").first()).toContainText("failed");
  await button(el, "Empty").click();
  await expect(grid.locator("[aria-live]").first()).toHaveText("No records");
});
test("tree keyboard range, picker scoping and comparison", async ({ page }) => {
  const tree = await docs(page, "ResourceTree");
  await tree.getByRole("treeitem").first().press("ArrowRight");
  const worker = tree.getByText("worker-1");
  await expect(worker).toHaveAttribute("aria-posinset", "1");
  expect(+(await worker.getAttribute("aria-setsize"))).toBe(
    await tree.locator("[aria-level='2']").count(),
  );
  await worker.press("Space");
  await worker.press("Shift+ArrowDown");
  await expect(tree.locator("[aria-selected=true]")).toHaveCount(2);
  const picker = page.locator("#ResourcePicker");
  await button(picker, "Next").click();
  await picker.getByLabel(/worker-4/).check();
  await button(picker, "Switch region").click();
  await expect(picker.getByRole("alert")).toContainText("East");
  await button(picker, "Remove invalid").click();
  const compare = page.locator("#ComparisonTable");
  await compare.getByLabel("Differences only").check();
  await expect(compare.locator("tbody")).not.toContainText("Region");
  for (const text of ["Absent", "0", "Unknown"])
    await expect(
      compare.getByRole("cell", { name: text, exact: true }),
    ).toBeVisible();
});
test("command confirmation, recent actions and Escape restore focus", async ({
  page,
}) => {
  const el = await docs(page, "CommandPalette");
  const trigger = button(el, "Commands");
  await trigger.focus();
  await page.keyboard.press("Control+j");
  const input = el.getByLabel("Search commands");
  await expect(input).toBeFocused();
  await input.fill("Delete");
  await expect(el.getByText("1 command", { exact: true })).toBeAttached();
  await input.fill("");
  await button(el, "Delete sandbox").click();
  await button(el, "Cancel").click();
  await button(el, "Inspect API").click();
  await trigger.click();
  await expect(el.getByText("Recent", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});
test("bulk retry never replays successes, scope changes and operation controls", async ({
  page,
}) => {
  const el = await docs(page, "BulkActionBar");
  await el.getByLabel("Action scope").selectOption("all");
  await button(el, "Restart").click();
  await expect(el).toContainText("5 records");
  await button(el, "Confirm").click();
  await expect(el).toContainText("4 succeeded");
  await button(el, "Retry failed").click();
  await expect(el).toContainText("1 record?");
  await button(el, "Confirm").click();
  await expect(el).toContainText("5 succeeded");
  const scope = page.locator("#ScopeSwitcher");
  await scope.getByLabel("organization").selectOption("Atlas");
  await expect(scope).toContainText("Atlas / Test");
  const jobs = page.locator("#OperationsCenter");
  await button(jobs, "Cancel").click();
  await expect(jobs.locator("[aria-live]").first()).toHaveText("canceled");
  await button(jobs, "Retry").click();
  await expect(jobs.locator("[aria-live]").first()).toContainText("running");
});
test("navigation remembers pins, dark compact mobile layout fits", async ({
  page,
}) => {
  const el = await docs(page, "Navigation");
  await button(el, "Pinned and recent").click();
  await button(el, "Pin current").click();
  await page.reload();
  await button(el, "Pinned and recent").click();
  await expect(button(el, "Unpin current")).toBeVisible();
  await button(page, "Toggle theme").click();
  await button(page, "Compact").click();
  await page.setViewportSize({ width: 360, height: 720 });
  await expect(page.locator(".site")).toHaveAttribute(
    "data-density",
    "compact",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});
for (const route of ["/", "/classic"])
  test("Next.js collection on " + route, async ({ page }) => {
    await page.goto("http://127.0.0.1:3217" + route, {
      waitUntil: "networkidle",
    });
    await button(page, "Preview Orders").click();
    await expect(page.getByText("Inspect Orders")).toBeVisible();
    await button(page, "Close preview").click();
    await expect(button(page, "Preview Orders")).toBeFocused();
  });
test("cancel a branch, preserve expansion across refresh, retry only the failed load", async ({
  page,
}) => {
  const tree = await docs(page, "ResourceTree");
  const root = tree.getByRole("treeitem").first();
  await root.press("ArrowRight");
  await root.press("ArrowLeft");
  await expect(root).toHaveAttribute("aria-expanded", "false");
  await root.press("ArrowRight");
  await expect(tree.getByRole("treeitem")).toHaveCount(5);
  await button(tree, "Refresh tree").click();
  await expect(root).toHaveAttribute("aria-expanded", "true");
  await button(tree, "Simulate failure").click();
  await expect(root).toContainText("Retry");
  await root.press("Enter");
  await expect(tree.getByRole("treeitem")).toHaveCount(5);
});
test("rejecting a scope change preserves the draft, accepting it remounts children", async ({
  page,
}) => {
  const el = await docs(page, "ScopeSwitcher");
  await expect(
    el.locator('option[value="West"],option:text-is("West")'),
  ).toBeDisabled();
  await el.getByLabel("Draft").fill("Unsaved");
  page.once("dialog", (d) => d.dismiss());
  await el.getByLabel("organization").selectOption("Atlas");
  await expect(el.getByLabel("Draft")).toHaveValue("Unsaved");
  await expect(el.getByLabel("organization")).toHaveValue("Acme");
  page.once("dialog", (d) => d.accept());
  await el.getByLabel("organization").selectOption("Atlas");
  await expect(el.getByLabel("Draft")).toHaveValue("");
});
test("stale command responses are ignored and destructive commands require confirmation", async ({
  page,
}) => {
  const el = await docs(page, "CommandPalette");
  await button(el, "Commands").click();
  const input = el.getByLabel("Search commands");
  await input.fill("I");
  await input.fill("Delete");
  await page.waitForTimeout(450);
  await expect(button(el, "Inspect API")).toHaveCount(0);
  await input.press("Enter");
  await expect(el).not.toContainText("Simulated");
  await button(el, "Confirm action").click();
  await expect(el).toContainText("Simulated · Delete sandbox");
});
test("adapter exceptions are surfaced without losing unsaved text", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw Error("Quota exceeded");
    };
  });
  const el = await docs(page, "SavedViews");
  await el.getByLabel("View name").fill("Draft");
  await button(el, "Save view").click();
  await expect(el.getByRole("alert")).toContainText("Unable to save");
  await expect(el.getByLabel("View name")).toHaveValue("Draft");
});
test("retain keyed selection through a refresh and offer keyboard row actions", async ({
  page,
}) => {
  const el = await docs(page, "DataTable");
  const first = el.getByLabel("Select worker-1", { exact: true });
  await first.check();
  for (const action of ["Loading", "Error", "Ready"]) {
    await button(el, action).click();
    await expect(first).toBeChecked();
  }
  await page.goto("/");
  await page.locator("tbody button[data-preview]").first().press("Enter");
  await expect(button(page, "Close preview")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(
    page.locator("tbody button[data-preview]").first(),
  ).toBeFocused();
});
