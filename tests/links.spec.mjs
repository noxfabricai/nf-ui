import { test, expect } from "@playwright/test";

const next = "http://127.0.0.1:3217";
const link = (scope, name) => scope.getByRole("link", { name, exact: true });
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
/** Survives navigation in place and is lost when the document reloads. */
const mark = (page) => page.evaluate(() => (window.sameDocument = true));
const isSameDocument = (page) => page.evaluate(() => !!window.sameDocument);
const openInNewTab = async (page, target) => {
  const [tab] = await Promise.all([
    page.context().waitForEvent("page"),
    target.click({ modifiers: ["ControlOrMeta"] }),
  ]);
  await tab.waitForLoadState();
  return tab;
};
test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
});

for (const base of ["/tables", "/tables-classic"]) {
  test(`${base} renders pages of records and links without JavaScript`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      await page.goto(next + base + "/invoices");
      const table = page.getByRole("table", { name: "Invoices" });
      await expect(table.locator("tbody tr")).toHaveCount(10);
      await expect(table).toHaveAttribute("aria-rowcount", "62");
      await expect(table).toContainText("$1,284.60");
      await expect(table).toContainText("Dec 1, 2026");
      const pager = page.getByRole("navigation", { name: "Invoices pages" });
      await expect(pager).toContainText("1–10 of 61");
      await link(pager, "Next page").click();
      await expect(page).toHaveURL(next + base + "/invoices?page=2");
      await expect(pager).toContainText("11–20 of 61");
      await link(table, "INV-2051").click();
      await expect(page).toHaveURL(/record=INV-2051/);
      const nav = page.getByRole("navigation", { name: "Workspace" });
      await link(nav, "Logs").click();
      await expect(
        page.getByRole("navigation", { name: "Delivery logs pages" }),
      ).toContainText("1–10 of more than 10");
      const crumbs = page.getByRole("navigation", { name: "Breadcrumbs" });
      await link(crumbs, "Acme console").click();
      await expect(page).toHaveURL(next + base + "/invoices");
    } finally {
      await context.close();
    }
  });

  test(`${base} routes in place and leaves modified clicks to the browser`, async ({
    page,
  }) => {
    const errors = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto(next + base + "/invoices", { waitUntil: "networkidle" });
    await mark(page);
    const nav = page.getByRole("navigation", { name: "Workspace" });
    const logs = link(nav, "Logs");
    await expect(logs).toHaveAccessibleDescription("6 failed deliveries");
    await expect(nav.getByRole("group", { name: "Delivery" })).toBeVisible();

    const tab = await openInNewTab(page, logs);
    await expect(tab).toHaveURL(next + base + "/logs");
    await tab.close();
    await expect(page).toHaveURL(next + base + "/invoices");

    await logs.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(next + base + "/logs");
    await expect(logs).toHaveAttribute("aria-current", "page");
    const pager = page.getByRole("navigation", { name: "Delivery logs pages" });
    for (const range of ["11–20 of more", "21–30 of more", "31–40 of more"]) {
      await link(pager, "Next page").click();
      await expect(pager).toContainText(range);
    }
    await link(pager, "Next page").click();
    await expect(pager).toContainText("41–45 of 45");
    await expect(link(pager, "Next page")).toBeDisabled();
    await link(page, "Open evt_9001").click();
    await expect(page).toHaveURL(/record=evt_9001/);

    const crumbs = page.getByRole("navigation", { name: "Breadcrumbs" });
    const parentTab = await openInNewTab(page, link(crumbs, "Acme console"));
    await expect(parentTab).toHaveURL(next + base + "/invoices");
    await parentTab.close();
    await link(crumbs, "Acme console").click();
    await expect(page).toHaveURL(next + base + "/invoices");
    expect(await isSameDocument(page)).toBe(true);
    expect(errors).toEqual([]);
  });

  test(`${base} offers the audit export only with permission`, async ({
    page,
  }) => {
    const exportLink = link(page, "Export audit records");
    await page.goto(next + base + "/audit");
    await expect(page.getByText("1–20 of 1,204")).toBeVisible();
    await expect(exportLink).toHaveCount(0);
    expect((await page.request.get(next + "/audit-export")).status()).toBe(403);
    await page
      .context()
      .addCookies([{ name: "demo-role", value: "auditor", url: next }]);
    await page.reload({ waitUntil: "networkidle" });
    const download = page.waitForEvent("download");
    await exportLink.click();
    expect((await download).suggestedFilename()).toBe("audit-records.csv");
  });

  test(`${base} closes the mobile menu after a link and fits the screen`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(next + base + "/invoices", { waitUntil: "networkidle" });
    const nav = page.getByRole("navigation", { name: "Workspace" });
    await expect(nav).toBeHidden();
    await button(page, "Menu").click();
    await expect(button(nav, "Close menu")).toBeFocused();
    await link(nav, "Logs").click();
    await expect(page).toHaveURL(next + base + "/logs");
    await expect(nav).toBeHidden();
    const scroller = page.locator(".nf-overflow");
    const size = await scroller.evaluate((el) => [
      el.scrollWidth,
      el.clientWidth,
      document.documentElement.scrollWidth,
    ]);
    expect(size[0]).toBeGreaterThan(size[1]);
    expect(size[2]).toBe(375);
  });
}

test("the Vite console routes in place and opens new tabs", async ({
  page,
}) => {
  await page.goto("/");
  await mark(page);
  const nav = page.getByRole("navigation", { name: "Workspace" });
  const tab = await openInNewTab(page, link(nav, "Message inspector"));
  await expect(tab.locator(".inspect")).toBeVisible();
  await tab.close();
  await expect(page.locator(".inspect")).toHaveCount(0);
  await link(nav, "Message inspector").click();
  await expect(page.locator(".inspect")).toBeVisible();
  await link(nav, "Email logs").click();
  const message = page.locator("tbody a").first();
  const id = await message.innerText();
  await message.click();
  await expect(page).toHaveURL(new RegExp("message=" + id));
  await page.goBack();
  const pager = page.getByRole("navigation", { name: "Email logs pages" });
  const second = await openInNewTab(page, link(pager, "Next page"));
  await expect(
    second.getByRole("navigation", { name: "Email logs pages" }),
  ).toContainText("26–50");
  await expect(pager).toContainText("1–25");
  expect(await isSameDocument(page)).toBe(true);
});

test("command links close the palette, restore focus and then navigate", async ({
  page,
}) => {
  await page.goto("/docs/reference.html#CommandPalette");
  const el = page.locator("#CommandPalette .preview");
  const trigger = button(el, "Commands");
  await trigger.click();
  const target = link(el, "Go to tables");
  await expect(target).toBeVisible();
  // Arrow keys move through buttons and links alike.
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowDown");
  await expect(target).toBeFocused();
  const tab = await openInNewTab(page, target);
  await tab.close();
  await expect(target).toBeVisible();
  await el.getByLabel("Search commands").fill("tables");
  await expect(button(el, "Inspect API")).toHaveCount(0);
  await expect(target).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#DataTable$/);
  await expect(el.getByRole("dialog")).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("documented links work before the page is hydrated", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:4217/docs/reference.html#Navigation");
    const crumbs = page
      .locator("#Navigation .preview")
      .getByRole("navigation", { name: "Breadcrumbs" });
    await link(crumbs, "Email").click();
    await expect(page).toHaveURL(/\?nav=mail#Navigation$/);
  } finally {
    await context.close();
  }
});
