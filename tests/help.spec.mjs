import { expect, test } from "@playwright/test";
import { allowClipboard } from "./clipboard.mjs";
import { installContrast, setTheme } from "./contrast.mjs";

const next = "http://127.0.0.1:3217";
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
});
const parts = (page) => ({
  help: page.getByRole("complementary", { name: "Help", exact: true }),
  toggle: button(page, "Help"),
  timeout: page.getByRole("textbox", { name: "Statement timeout" }),
  news: page.locator(".nf-help-layout > [aria-live]"),
  title: (name) => page.getByRole("heading", { name, exact: true }),
  tab: (name) => page.getByRole("tab", { name, exact: true }),
});
const open = async (page, route = "/help") => {
  await page.goto(next + route, { waitUntil: "networkidle" });
  return parts(page);
};

for (const route of ["/help", "/help-classic"])
  test("help opens, follows the page and returns the focus on " + route, async ({
    page,
  }) => {
    const { help, toggle, timeout, news, title, tab } = await open(page, route);
    await expect(help).toHaveCount(0);
    await timeout.fill("45s");
    await toggle.press("Enter");
    await expect(title("Connect to a database")).toBeFocused();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(news).toBeEmpty();
    // The page beside it stays usable and keeps what people typed.
    await expect(timeout).toHaveValue("45s");

    await tab("Backups").press("Enter");
    await expect(title("Back up and restore")).toBeVisible();
    await expect(news).toHaveText("The help now shows: Back up and restore");
    await expect(tab("Backups")).toBeFocused();
    await tab("Activity").press("Enter");
    await expect(help).toContainText("There is no help for this page yet");
    await expect(news).toHaveText("There is no help for this page yet");
    await expect(
      help.getByRole("link", { name: "Open documentation" }),
    ).toHaveAttribute("href", "https://docs.example.com");
    await expect(tab("Activity")).toBeFocused();

    await button(help, "Close help").focus();
    await page.keyboard.press("Escape");
    await expect(help).toHaveCount(0);
    await expect(toggle).toBeFocused();
    await expect(timeout).toHaveValue("45s");
  });

test("a deep link opens its section and gives the focus back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 420 });
  const { help, toggle, title } = await open(page);
  const link = button(page, "How timeouts work");
  await link.press("Enter");
  const section = title("Set a statement timeout");
  await expect(section).toBeFocused();
  await expect(section).toBeInViewport();
  // The header of the panel stays in view while its content scrolls.
  const top = (node) => node.evaluate((n) => n.getBoundingClientRect().top);
  await help.evaluate((node) => (node.scrollTop = 9999));
  expect(await top(help.locator("[data-nf-part=panel-header]"))).toBeCloseTo(
    (await top(help)) + 1,
    0,
  );
  await button(help, "Close help").press("Enter");
  await expect(link).toBeFocused();
  // Asked for from the page while the help is already open.
  await toggle.press("Enter");
  await expect(title("Connect to a database")).toBeFocused();
  await link.press("Enter");
  await expect(section).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(link).toBeFocused();
});

test("a deep link in the URL is there from the first paint", async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 1200, height: 420 });
  const { title } = await open(page, "/help?topic=connect&section=timeouts");
  await expect(title("Set a statement timeout")).toBeInViewport();
  // The page keeps its place, and the focus is not moved on load.
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(page.locator("body")).toBeFocused();
  const context = await browser.newContext({ javaScriptEnabled: false });
  const plain = await context.newPage();
  await plain.goto(next + "/help?topic=backups&section=gone");
  await expect(parts(plain).title("Back up and restore")).toBeVisible();
  await expect(parts(plain).help).toContainText(
    "The linked section is not available",
  );
  await context.close();
});

test("related topics open in the panel, and code can be copied", async ({
  page,
  context,
}) => {
  await allowClipboard(context);
  const { help, toggle, title } = await open(page);
  await toggle.press("Enter");
  await help.getByRole("link", { name: "Back up and restore" }).press("Enter");
  await expect(title("Back up and restore")).toBeFocused();
  const copy = button(help, "Copy: Restore from the command line");
  await copy.press("Enter");
  await expect(copy).toBeFocused();
  await expect(help.getByRole("status")).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "acme db restore orders-primary",
  );
  await help
    .getByRole("link", { name: "Connect to a database" })
    .press("Enter");
  await button(help, "Database roles").press("Enter");
  await expect(title("Database roles")).toBeFocused();
  await button(help, "Help for this page").press("Enter");
  await expect(title("Connect to a database")).toBeFocused();
  await expect(button(help, "Help for this page")).toHaveCount(0);
});

test("documentation links open beside the console", async ({ page }) => {
  await page
    .context()
    .route("https://docs.example.com/**", (route) =>
      route.fulfill({ contentType: "text/html", body: "<h1>Docs</h1>" }),
    );
  const { help, toggle, timeout } = await open(page);
  await timeout.fill("45s");
  await toggle.click();
  for (const name of [
    "Read more: Find the address (opens in a new tab)",
    "Open documentation (opens in a new tab)",
  ]) {
    const [tab] = await Promise.all([
      page.context().waitForEvent("page"),
      help.getByRole("link", { name }).click(),
    ]);
    await expect(tab.getByRole("heading")).toHaveText("Docs");
    await tab.close();
  }
  await expect(timeout).toHaveValue("45s");
});

test("missing, failed and broken help keep the page working", async ({
  page,
}) => {
  const { help, toggle, timeout, title } = await open(page);
  const box = (name) => page.getByRole("checkbox", { name, exact: true });
  await timeout.fill("45s");
  await button(page, "Open a removed topic").press("Enter");
  await expect(help).toBeFocused();
  await expect(help).toContainText("This help topic is not available");
  await button(help, "Help for this page").press("Enter");
  await expect(title("Connect to a database")).toBeFocused();

  await box("Simulate a failed request").check();
  await expect(help.getByRole("alert")).toContainText("could not be loaded");
  await expect(
    help.getByRole("link", { name: "Open documentation" }),
  ).toBeVisible();
  await button(help, "Retry").press("Enter");
  await expect(title("Connect to a database")).toBeFocused();

  await box("Simulate loading").check();
  await expect(help).toHaveAttribute("aria-busy", "true");
  await box("Simulate loading").uncheck();
  await box("Simulate broken content").check();
  await expect(help.getByRole("alert")).toContainText("could not be shown");
  await expect(
    help.getByRole("link", { name: "Open documentation" }),
  ).toHaveAttribute("href", "https://docs.example.com/databases/connect");
  await expect(timeout).toHaveValue("45s");
  await toggle.press("Enter");
  await expect(help).toHaveCount(0);
  await expect(toggle).toBeFocused();
});

for (const theme of ["light", "dark"])
  test(`help stays readable at 375px in ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/docs/reference.html#HelpPanel");
    await setTheme(page, theme);
    await installContrast(page);
    const preview = page.locator("#HelpPanel .preview");
    const toggle = button(preview, "Help");
    await toggle.press("Enter");
    const help = preview.getByRole("complementary", { name: "Help" });
    const heading = help.getByRole("heading", { name: "Connect to a database" });
    await expect(heading).toBeInViewport();
    // It comes after the page in the document and on the screen.
    const gap = await preview.locator(".nf-help-layout").evaluate((node) => {
      const [first, last] = [node.firstElementChild, node.lastElementChild];
      return (
        last.getBoundingClientRect().top - first.getBoundingClientRect().bottom
      );
    });
    expect(gap).toBe(16);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(375);
    const ratios = await help
      .locator(":is(h2, h3, h4, div, p, li, a, button, code, figcaption span)")
      .evaluateAll((nodes) =>
        nodes
          .filter((n) =>
            [...n.childNodes].some((c) => c.nodeType === 3 && c.data.trim()),
          )
          .map((n) => [
            n.textContent,
            window.contrast(getComputedStyle(n).color, n),
          ]),
      );
    expect(ratios.length).toBeGreaterThan(20);
    expect(ratios.filter(([, ratio]) => ratio < 4.5)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(toggle).toBeFocused();
    await expect(toggle).toBeInViewport();
  });
