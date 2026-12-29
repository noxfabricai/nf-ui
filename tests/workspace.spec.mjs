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
  await expect(
    page.getByLabel("Action scope").getByRole("combobox"),
  ).toHaveCount(0);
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
  await expect(page.getByRole("region", { name: "Message" })).toBeVisible();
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
  const menu = page.locator(".nf-views");
  const trigger = menu.getByRole("button", { name: /^Saved views/ });
  await trigger.click();
  await menu.getByLabel("View name").fill("Failures");
  await button(menu, "Save view").click();
  await expect(trigger).toContainText("Failures");
  await button(menu, "Rename Failures").click();
  const name = menu.getByLabel("View name");
  await expect(name).toBeFocused();
  await name.fill("Service failures");
  await name.press("Enter");
  await expect(button(menu, "Service failures")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await link(page, "Email logs").click();
  await button(page, "Service failures").click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.locator("th")).toHaveCount(6);
  await page.goBack();
  await expect(page.getByLabel("Search emails")).toHaveValue("");
  await page.goForward();
  await expect(page.getByLabel("Search emails")).toHaveValue("status:Failed");
  await trigger.click();
  await button(menu, "Remove Service failures").click();
  await expect(button(menu, "Cancel")).toBeFocused();
  await button(menu, "Remove").click();
  await expect(menu).toContainText("No saved views");
  await expect(button(page, "Service failures")).toHaveCount(0);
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
  await expect(input).toHaveAccessibleDescription(/contains.*character/);
  await expect(el.locator("code")).toContainText("New York");
});
test("applied filters are chips that can be removed with the keyboard", async ({
  page,
}) => {
  const el = await docs(page, "FilterBuilder");
  const input = el.getByLabel("Filter query");
  await input.fill("region:East AND count>=10 AND (count<90 OR active=true)");
  await input.press("Enter");
  const chips = el.getByRole("group", { name: "Applied filters" });
  await expect(chips.getByRole("button")).toHaveCount(3);
  const count = button(chips, "Remove filter count >= 10");
  await count.focus();
  await page.keyboard.press("Enter");
  await expect(chips.getByRole("button")).toHaveCount(2);
  await expect(el.locator("code")).not.toContainText(">=");
  // The next chip, and the last one after it, take over the focus.
  await expect(chips.getByRole("button").last()).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(button(chips, "Remove filter region: East")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(chips).toHaveCount(0);
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("");
  // An OR cannot be split, so it is one filter.
  await input.fill("region:East OR count<3");
  await input.press("Enter");
  await expect(chips.getByRole("button")).toHaveCount(1);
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
  await expect(grid.locator(".nf-grid-blank")).toHaveText("No records");
  await expect(grid.locator("[aria-live]").first()).toBeEmpty();
  await button(el, "First load").click();
  await expect(grid).toHaveAttribute("aria-busy", "true");
  await expect(grid.locator(".nf-skeleton").first()).toBeVisible();
  await expect(grid.locator("[aria-live]").first()).toHaveText(
    "Loading records…",
  );
});
test("tree keyboard range, picker scoping and comparison", async ({ page }) => {
  const tree = await docs(page, "ResourceTree");
  await tree.getByRole("treeitem").first().press("ArrowRight");
  const region = tree.getByText("us-east-1");
  await expect(region).toHaveAttribute("aria-posinset", "1");
  expect(+(await region.getAttribute("aria-setsize"))).toBe(
    await tree.locator("[aria-level='2']").count(),
  );
  await region.press("Space");
  await region.press("Shift+ArrowDown");
  const selected = tree.locator("[aria-selected=true]");
  await expect(selected).toHaveCount(2);
  // The pointer does not hide the selection, which fills the whole row.
  const fill = () =>
    selected.first().evaluate((node) => getComputedStyle(node).backgroundColor);
  const before = await fill();
  await selected.first().hover();
  expect(await fill()).toBe(before);
  const row = await selected.first().boundingBox();
  const box = await tree.getByRole("tree").boundingBox();
  expect(box.width - row.width).toBeLessThan(12);
  const picker = page.locator("#ResourcePicker");
  await button(picker, "Next").click();
  await picker.getByLabel(/billing-exports/).check();
  await button(picker, "Switch region").click();
  await expect(picker.getByRole("alert")).toContainText("East");
  await button(picker, "Remove invalid").click();
  const compare = page.locator("#ComparisonTable");
  await expect(
    compare.getByRole("rowheader", { name: "Image Values differ" }),
  ).toBeVisible();
  await expect(compare.locator("tr", { hasText: "Image" }).locator("[data-different]")).toHaveText("node:22.9");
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
  const remove = button(el, "Delete sandbox");
  await expect(remove).toHaveAccessibleDescription("Asks to confirm");
  await remove.click();
  await expect(button(el, "Cancel")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(input).toBeFocused();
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
  await button(el, "Select all 5 matching").click();
  await expect(el).toContainText("All 5 matching");
  await button(el, "Delete").click();
  // The first new button takes the focus, which is the safe one.
  await expect(button(el, "Cancel")).toBeFocused();
  await expect(button(el, "Confirm")).toHaveAttribute("data-tone", "danger");
  await page.keyboard.press("Enter");
  await button(el, "Restart").click();
  await expect(el).toContainText("5 records");
  await button(el, "Confirm").click();
  await expect(el).toContainText("4 succeeded");
  await expect(button(el, "Retry failed")).toBeFocused();
  await button(el, "Retry failed").click();
  await expect(el).toContainText("1 record?");
  await button(el, "Confirm").click();
  await expect(el).toContainText("5 succeeded");
  const scope = page.locator("#ScopeSwitcher");
  await scope.getByLabel("Organization").selectOption("Atlas");
  await expect(scope).toContainText("Atlas / Test");
  const jobs = page.locator("#OperationsCenter");
  const job = jobs.getByRole("listitem").first();
  await button(job, "Cancel").focus();
  await page.keyboard.press("Enter");
  await expect(job.locator("[aria-live]")).toHaveText("Canceled");
  await expect(button(job, "Retry")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(job.locator("[aria-live]")).toContainText("Running");
  await expect(button(job, "Cancel")).toBeFocused();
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
  await button(el, "Unpin Logs").click();
  await expect(el).toContainText("No pinned pages");
  await expect(button(el, "Pinned and recent")).toBeFocused();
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
  await expect(tree.getByRole("treeitem")).toHaveCount(3);
  await button(tree, "Refresh tree").click();
  await expect(root).toHaveAttribute("aria-expanded", "true");
  await button(tree, "Simulate failure").click();
  await expect(root).toContainText("Retry");
  await root.press("Enter");
  await expect(tree.getByRole("treeitem")).toHaveCount(3);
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
  await el.getByLabel("Organization").selectOption("Atlas");
  await expect(el.getByLabel("Draft")).toHaveValue("Unsaved");
  await expect(el.getByLabel("Organization")).toHaveValue("Acme");
  page.once("dialog", (d) => d.accept());
  await el.getByLabel("Organization").selectOption("Atlas");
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
  await button(el, "Saved views").click();
  await expect(el.getByRole("alert")).toHaveCount(0);
  await button(el, "Save view").click();
  await expect(el.getByRole("alert")).toContainText("unique");
  await el.getByLabel("View name").fill("Draft");
  await expect(el.getByRole("alert")).toHaveCount(0);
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
test("comparison headers stay in view and equal rows can all be hidden", async ({
  page,
}) => {
  const el = await docs(page, "ComparisonTable");
  const scroll = el.locator(".nf-overflow");
  const corner = el.locator("thead th").first();
  await scroll.evaluate((node) => {
    node.style.width = "240px";
    node.style.maxHeight = "120px";
  });
  const before = await corner.boundingBox();
  await scroll.evaluate((node) => node.scrollTo(80, 60));
  expect(await scroll.evaluate((node) => [node.scrollLeft, node.scrollTop])).toEqual([80, 60]);
  expect(await corner.boundingBox()).toEqual(before);
  // It also covers the cells that scroll below it.
  const { x, y, width, height } = before;
  expect(
    await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y).textContent,
      [x + width / 2, y + height / 2],
    ),
  ).toBe("Field");
});
test("header controls show with the pointer or the focus", async ({ page }) => {
  const el = await docs(page, "DataTable");
  const width = el.getByLabel("Resize Region");
  await page.mouse.move(0, 0);
  await expect(width).toHaveCSS("opacity", "0");
  await el.locator("th", { hasText: "Region" }).hover();
  await expect(width).toHaveCSS("opacity", "1");
  await page.mouse.move(0, 0);
  await button(el, "Pin Region").focus();
  await page.keyboard.press("Tab");
  await expect(width).toBeFocused();
  await expect(width).toHaveCSS("opacity", "1");
});
test("the divider moves with the pointer and the keyboard", async ({ page }) => {
  const el = await docs(page, "SplitPanel");
  const divider = el.getByRole("separator");
  await divider.press("Home");
  await expect(divider).toHaveAttribute("aria-valuenow", "320");
  const { x, y } = await divider.boundingBox();
  await page.mouse.move(x + 6, y + 20);
  await page.mouse.down();
  await page.mouse.move(x - 24, y + 20);
  await page.mouse.up();
  const value = Number(await divider.getAttribute("aria-valuenow"));
  expect(value).toBeGreaterThan(335);
  expect(value).toBeLessThan(365);
  await button(el, "Close preview").click();
  await expect(divider).toHaveCount(0);
  await button(el, "Preview East").click();
  await expect(el.getByRole("region", { name: "East region" })).toBeVisible();
  await expect(button(el, "Close preview")).toBeFocused();
});
test("only the active item is marked and the recent pages leave it out", async ({
  page,
}) => {
  const el = await docs(page, "Navigation");
  const main = el.locator(".nf-nav-items");
  const fill = (name) =>
    link(main, name).evaluate((node) => getComputedStyle(node).backgroundColor);
  await page.mouse.move(0, 0);
  expect(await fill("Email")).toBe(await fill("Domains"));
  expect(await fill("Logs")).not.toBe(await fill("Domains"));
  await link(main, "Domains").click();
  await button(el, "Pinned and recent").click();
  const recent = el.getByRole("list", { name: "Recent" });
  await expect(link(recent, "Logs")).toBeVisible();
  await expect(link(recent, "Domains")).toHaveCount(0);
});
test("a rejected scope change returns the focus to its menu", async ({
  page,
}) => {
  const el = await docs(page, "ScopeSwitcher");
  await el.getByLabel("Draft").fill("Unsaved");
  page.once("dialog", (d) => d.dismiss());
  const menu = el.getByLabel("Environment");
  await menu.focus();
  await menu.selectOption("Staging");
  await expect(menu).toHaveValue("Production");
  await expect(menu).toBeFocused();
});
test("Enter on a destructive command only asks, and the close button closes", async ({
  page,
}) => {
  const el = await docs(page, "CommandPalette");
  await button(el, "Commands").click();
  const input = el.getByLabel("Search commands");
  await input.fill("Delete");
  await expect(button(el, "Delete sandbox")).toBeVisible();
  await input.press("Enter");
  await expect(button(el, "Cancel")).toBeFocused();
  await expect(el.getByText("Confirm Delete sandbox?")).toBeVisible();
  await button(el, "Cancel").click();
  await expect(input).toHaveValue("Delete");
  await input.fill("nothing like this");
  await expect(el.getByText("No commands found")).toBeVisible();
  await button(el, "Close").click();
  await expect(button(el, "Commands")).toBeFocused();
});
test("paging a picker keeps the focus on a button that works", async ({
  page,
}) => {
  const el = await docs(page, "ResourcePicker");
  const next = button(el, "Next");
  await expect(next).toBeEnabled();
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(el).toContainText("Page 2");
  await expect(next).toBeDisabled();
  await expect(button(el, "Previous")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(el).toContainText("Page 1");
  await expect(next).toBeFocused();
  await el.getByLabel("Find resources").fill("zzz");
  await expect(el.getByRole("status")).toContainText("No matches");
});
test("operations line up in columns and stack when narrow", async ({
  page,
}) => {
  const el = await docs(page, "OperationsCenter");
  const states = el.locator("[aria-live]");
  await expect(states).toHaveCount(4);
  const lefts = async () =>
    states.evaluateAll((all) =>
      all.map((node) => Math.round(node.getBoundingClientRect().left)),
    );
  expect(new Set(await lefts()).size).toBe(1);
  await page.setViewportSize({ width: 375, height: 800 });
  const name = el.getByText("Export logs", { exact: true });
  const [title, state] = [
    await name.boundingBox(),
    await states.first().boundingBox(),
  ];
  expect(state.y).toBeGreaterThanOrEqual(title.y + title.height);
});
test("the outline wraps a long name between its words", async ({ page }) => {
  await page.setViewportSize({ width: 1380, height: 900 });
  const el = await docs(page, "PageOutline");
  const item = link(el, "NetworkAllowlistEditor");
  await expect(item).toBeVisible();
  const lines = await item.evaluate((node) => {
    const rows = new Map();
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      for (const { top } of range.getClientRects())
        rows.set(top, (rows.get(top) ?? "") + walker.currentNode.data);
    }
    return [...rows.values()];
  });
  expect(lines.length).toBeGreaterThan(1);
  expect(lines.join("")).toBe("NetworkAllowlistEditor");
});
