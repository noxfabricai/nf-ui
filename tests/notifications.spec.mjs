import { expect, test } from "@playwright/test";
import { installContrast, setTheme } from "./contrast.mjs";

const next = "http://127.0.0.1:3217";
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const box = (scope, name) =>
  scope.getByRole("checkbox", { name, exact: true });
test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
});
const open = async (page, route = "/notifications") => {
  await page.goto(next + route, { waitUntil: "networkidle" });
  const region = page.getByRole("region", { name: "Notifications" });
  return {
    region,
    news: region.locator(":scope > [aria-live]"),
    items: region.getByRole("listitem"),
    fail: box(page, "Simulate save failure"),
    lag: box(region, "Read: Replication is behind"),
    webhook: box(region, "Read: Webhook endpoint keeps failing"),
  };
};

for (const [route, zone, days] of [
  // 03:30 UTC is still the day before in New York.
  ["/notifications", "05:42 EST", ["Dec 28, 2026", "Dec 27, 2026"]],
  ["/notifications-classic", "10:42 UTC", ["Dec 28, 2026", "Dec 27, 2026"]],
])
  test("group, read and fail with the keyboard on " + route, async ({
    page,
  }) => {
    const { region, news, items, fail, lag, webhook } = await open(page, route);
    // Two deliveries of one event show once, with both resources.
    await expect(items).toHaveCount(5);
    await expect(items.first()).toContainText("orders-primary");
    await expect(items.first()).toContainText("orders-replica");
    await expect(items.first()).toContainText(zone);
    await expect(region).toContainText("4 unread");
    await expect(news).toBeEmpty();
    const headings = region.getByRole("heading", { level: 3 });
    await expect(headings).toHaveText(["Critical", "Warning", "Information"]);
    await expect(region.locator(".nf-badge")).toHaveText([
      "1 unread",
      "2 unread",
      "1 unread",
    ]);

    await fail.press("Space");
    await lag.press("Space");
    await expect(region.getByRole("alert")).toHaveText(
      "The change could not be saved. Try again.",
    );
    await expect(lag).not.toBeChecked();
    await expect(lag).toBeFocused();
    await button(region, "Mark all as read").press("Enter");
    await expect(region.getByRole("alert").first()).toContainText(
      "could not be marked as read",
    );
    await expect(button(region, "Mark all as read")).toBeFocused();

    await fail.press("Space");
    await lag.press("Space");
    // It keeps its name and the focus while it saves.
    await expect(lag).toBeFocused();
    await expect(news).toHaveText("Marked as read: Replication is behind");
    await expect(lag).toBeChecked();
    await expect(lag).toBeFocused();
    await expect(region).toContainText("3 unread");
    await lag.press("Space");
    await expect(news).toHaveText("Marked as unread: Replication is behind");

    const group = region.getByRole("combobox", { name: "Group by" });
    await group.focus();
    await group.selectOption("Source");
    await expect(headings).toHaveText([
      "API keys",
      "Domains",
      "Managed PostgreSQL",
      "Webhooks",
    ]);
    await group.selectOption("Date");
    await expect(headings).toHaveText(days);
    await expect(group).toBeFocused();

    // The next notification takes the focus of one that leaves the list.
    await box(region, "Unread only").press("Space");
    await expect(items).toHaveCount(4);
    await lag.press("Space");
    await expect(items).toHaveCount(3);
    await expect(webhook).toBeFocused();

    await button(region, "Mark all as read").press("Enter");
    await expect(news).toHaveText("3 notifications marked as read.");
    await expect(region).toContainText("You have read everything");
    await expect(region).toContainText("No unread notifications");
    await expect(button(region, "Mark all as read")).toBeFocused();
  });

test("arrivals are announced once, and repeated deliveries are not", async ({
  page,
}) => {
  const { region, news, items } = await open(page);
  await button(page, "Receive an event").press("Enter");
  await expect(news).toHaveText(
    "New notification: Storage is almost full. Critical. Object storage.",
  );
  await expect(items).toHaveCount(6);
  await box(region, "Read: Storage is almost full").press("Space");
  await expect(news).toHaveText("Marked as read: Storage is almost full");
  // The same event arrives again and stays read.
  await button(page, "Receive an event").press("Enter");
  await expect(items).toHaveCount(6);
  await expect(box(region, "Read: Storage is almost full")).toBeChecked();
  await expect(news).toHaveText("Marked as read: Storage is almost full");
  await expect(region).toContainText("4 unread");
});

test("a resource link navigates and marks its notification", async ({
  page,
}) => {
  await page
    .context()
    .route("https://console.example.com/**", (route) =>
      route.fulfill({ contentType: "text/html", body: "<h1>Resource</h1>" }),
    );
  const { region, lag } = await open(page);
  await box(region, "Unread only").check();
  const link = region.getByRole("link", { name: "orders-replica" });
  const [tab] = await Promise.all([
    page.context().waitForEvent("page"),
    link.click({ modifiers: ["ControlOrMeta"] }),
  ]);
  await expect(tab.getByRole("heading")).toHaveText("Resource");
  await expect(lag).toHaveCount(0);
  await region.getByRole("link", { name: "Order events" }).press("Enter");
  await expect(page).toHaveURL("https://console.example.com/webhooks/wh_7");
});

test("a failed refresh keeps the last known notifications", async ({
  page,
}) => {
  const { region, items } = await open(page);
  await box(page, "Simulate refresh failure").press("Space");
  await expect(region.getByRole("alert")).toContainText("last known");
  await expect(items).toHaveCount(5);
  await button(region, "Retry").press("Enter");
  await expect(region.getByRole("alert")).toHaveCount(0);
});

for (const theme of ["light", "dark"])
  test(`notifications stay readable at 375px in ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/docs/reference.html#NotificationCenter");
    const preview = page.locator("#NotificationCenter .preview");
    await preview.scrollIntoViewIfNeeded();
    await setTheme(page, theme);
    // The docs reset link styles, as many apps do.
    await expect(
      preview.getByRole("link", { name: "Order events" }),
    ).toHaveCSS("text-decoration-line", "underline");
    await installContrast(page);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(375);
    const ratios = await preview
      .locator(".nf-notifications :is(h2, h3, span, div, time, label, a, button)")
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
    expect(ratios.length).toBeGreaterThan(30);
    expect(ratios.filter(([, ratio]) => ratio < 4.5)).toEqual([]);
  });
