import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
async function demo(page, name) {
  await page.goto("/docs/reference.html#" + name);
  const el = page.locator("#" + name + " .preview");
  await el.scrollIntoViewIfNeeded();
  return el;
}
test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
});
test("absolute window validates DST, resolves presets and restores the URL", async ({
  page,
}) => {
  const el = await demo(page, "TimeRangePicker");
  await el.getByLabel("Time zone").selectOption("America/New_York");
  await el.getByLabel("Start", { exact: true }).fill("2026-03-08T02:30");
  await button(el, "Apply range").click();
  await expect(el.getByRole("alert")).toContainText("does not exist");
  await el.getByRole("combobox", { name: "Period" }).selectOption("60");
  await el
    .getByRole("combobox", { name: "Comparison" })
    .selectOption("previous");
  await button(el, "Apply range").click();
  await expect(page).toHaveURL(/compareFrom=/);
  const p = new URL(page.url()).searchParams;
  expect(+p.get("to") - Number(p.get("from"))).toEqual(3600000);
  expect(p.get("compareTo")).toBe(p.get("from"));
  await page.reload();
  await expect(el.getByLabel("Time zone")).toHaveValue("America/New_York");
});
test("keyboard data inspection, comparison table, dimension filtering and aggregation", async ({
  page,
}) => {
  const el = await demo(page, "MetricsExplorer");
  await el.getByRole("combobox", { name: "Region" }).selectOption("East");
  await el.getByLabel("Aggregation").selectOption("sum");
  const slider = el.getByRole("slider");
  await expect(slider).toHaveAttribute("aria-valuetext", /East 0 req/);
  await slider.press("ArrowRight");
  await slider.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuetext", /No sample/);
  await button(el, "Show table").click();
  await expect(el.getByRole("table")).toContainText("Deployment");
  await expect(el.getByRole("table")).toContainText("East · comparison");
  await expect(el.getByRole("table")).not.toContainText("West");
});
test("bounded logs pause through overflow, highlight search and recover after disconnect", async ({
  page,
}) => {
  const el = await demo(page, "LiveLogViewer");
  await expect(el.locator(".nf-log>div")).toHaveCount(6);
  await button(el, "Pause").click();
  await button(el, "Stream 30 entries").click();
  await expect(el).toContainText("16 dropped");
  await expect(el.locator(".nf-log>div")).toHaveCount(6);
  await button(el, "Resume").click();
  await expect(el.locator(".nf-log>div")).toHaveCount(20);
  // The button says it, so only a pause without the button is announced.
  const news = el.locator(".nf-visually-hidden[aria-live]");
  await expect(news).toHaveText("");
  await el.getByLabel("Search logs").fill("Retry");
  await el.locator("mark").first().click();
  await expect(news).toHaveText("Paused");
  await expect(el.locator(".nf-json")).toContainText("request");
  await button(el, "Disconnect").click();
  await button(el, "Reconnect").click();
  await expect(el.getByRole("alert")).toHaveCount(0);
  await expect(el).toContainText("1 reconnects");
});
test("select nodes from graph and list then drill through to trace and log", async ({
  page,
}) => {
  const el = await demo(page, "ServiceTopology");
  await el.locator(".nf-map button").nth(1).click();
  await expect(button(el, "Delivery")).toHaveAttribute("aria-pressed", "true");
  await button(el, "Storage").press("Enter");
  await expect(el.locator(".nf-map button").nth(2)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await el.getByText("View filtered traces").click();
  const trace = page.locator("#TraceWaterfall");
  await expect(trace.locator("button.nf-span")).toHaveCount(1);
  await trace.getByText("View logs").click();
  await expect(page.locator("#LiveLogViewer .nf-log")).toContainText("storage");
});
test("waterfall zoom, failed spans and orphan details", async ({ page }) => {
  const el = await demo(page, "TraceWaterfall");
  await el.getByLabel("Zoom").selectOption("4");
  await expect(el).toContainText("detached");
  await expect(el.locator("button.nf-span").nth(1)).toHaveAccessibleName(
    /Storage.* 98 ms starts at 12 ms$/,
  );
  await el.getByText("Delivery · failed", { exact: false }).first().click();
  await expect(el.locator(".nf-json")).toContainText("timeout");
  await expect(el.getByText("View logs")).toHaveAttribute(
    "href",
    /service=delivery/,
  );
});
test("JSON export, clipboard and search see only sanitized values", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (v) => (window.copied = v) },
    }),
  );
  const el = await demo(page, "JSONInspector");
  const input = el.getByLabel("Search JSON");
  await input.fill("private-demo-value");
  await expect(el).toContainText("No matches");
  await input.fill("East");
  await button(el, "Copy path").click();
  expect(await page.evaluate(() => window.copied)).toBe('$["edge.route"][0]');
  await input.fill("token");
  await button(el, "Copy value").click();
  expect(await page.evaluate(() => window.copied)).toBe('"[redacted]"');
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    button(el, "Download JSON").click(),
  ]);
  const content = await readFile(await download.path(), "utf8");
  expect(content).toContain("[redacted]");
  expect(content).not.toContain("private-demo-value");
  await button(el, "Malformed").click();
  await expect(el.getByRole("alert")).toContainText("Cannot inspect");
  await button(el, "Oversized").click();
  await expect(el.getByRole("alert")).toContainText("byte limit");
});
test("timeline selects correlated payload and follows browser history", async ({
  page,
}) => {
  const el = await demo(page, "EventTimeline");
  await el.getByRole("button", { name: /Queued/ }).click();
  await expect(page).toHaveURL(/timelineEvent=evt-1/);
  await el.getByRole("button", { name: /Retry/ }).click();
  await expect(el.locator(".nf-json")).toContainText("attempt");
  await page.goBack();
  await expect(el.locator(".nf-json")).toContainText("Queued");
});
test("failed replay does not append, confirmed attempts have individual payloads", async ({
  page,
}) => {
  const el = await demo(page, "MessageInspector");
  await el.getByLabel("Simulate replay failure").check();
  await button(el, "Replay webhook").click();
  await button(el, "Confirm replay").click();
  await expect(el.getByRole("alert")).toContainText("not confirmed");
  await expect(el).toContainText("Webhook attempts (1)");
  await el.getByLabel("Simulate replay failure").uncheck();
  await button(el, "Confirm replay").click();
  await expect(el).toContainText("Webhook attempts (2)");
  await el.getByRole("button", { name: /Webhook #2/ }).click();
  await expect(el.locator(".nf-json")).toContainText("attempt");
  await expect(page).toHaveURL(/deliveryEvent=webhook/);
});
test("console replay is reloadable from the URL and audit history", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("tbody tr").nth(2).dblclick();
  const el = page.locator(".inspect");
  await expect(el).toContainText("550 5.1.1");
  await button(el, "Replay webhook").click();
  await button(el, "Confirm replay").click();
  await el.getByRole("button", { name: /Webhook #2/ }).click();
  await page.reload();
  await expect(el.locator(".nf-json")).toContainText("200");
  await button(el, "Headers").click();
  await expect(el.locator("pre")).toContainText("Message-ID");
  await button(page, "Activity log").click();
  await expect(page.getByRole("dialog")).toContainText("Replay webhook");
});
test("alert preview and destination validation", async ({ page }) => {
  const el = await demo(page, "AlertRuleEditor");
  await expect(el).toContainText("284 · firing");
  await el.getByLabel("Missing data").selectOption("recover");
  await expect(el).toContainText("284 · pending");
  await el.getByLabel("Destination").fill("invalid");
  await button(el, "Save rule").click();
  await expect(el.locator("[aria-live]")).toContainText("valid threshold");
  await el.getByLabel("Destination").fill("ops@example.org");
  await button(el, "Save rule").click();
  await expect(el.locator("[aria-live]")).toHaveText("Rule saved");
});
for (const route of ["/", "/classic"])
  test("Next.js chart and JSON hydrate on " + route, async ({ page }) => {
    await page.goto("http://127.0.0.1:3217" + route, {
      waitUntil: "networkidle",
    });
    await button(page, "Show table").click();
    await expect(page.locator(".nf-chart table")).toContainText("No sample");
    await button(page, "Preview Orders").click();
    await expect(page.locator(".nf-json")).toContainText("Orders");
  });
test("charts and graph keep their layout in a dark compact viewport", async ({
  page,
}) => {
  const metrics = await demo(page, "ChartPanel");
  await button(page, "Toggle theme").click();
  await button(page, "Compact").click();
  const plot = metrics.locator(".nf-plot > svg").first();
  expect((await plot.boundingBox()).width).toBeGreaterThan(400);
  const graph = page.locator("#ServiceTopology .nf-map svg");
  expect((await graph.boundingBox()).height).toBeGreaterThan(250);
  await page.setViewportSize({ width: 360, height: 760 });
  expect((await plot.boundingBox()).width).toBeGreaterThan(140);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});
test("JSON search steps between matching keys and copies the complete escaped path", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (v) => (window.copied = v) },
    }),
  );
  const el = await demo(page, "JSONInspector");
  await el.getByLabel("Search JSON").fill("e");
  await button(el, "Next").click();
  await expect(el.locator("output")).toContainText("2 of");
  await button(el, "Previous").click();
  await expect(el.locator("output")).toContainText("1 of");
  await el.getByLabel("Search JSON").fill("West");
  await button(el, "Copy path").click();
  expect(await page.evaluate(() => window.copied)).toBe('$["edge.route"][1]');
});
