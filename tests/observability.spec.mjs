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
  const trigger = el.getByRole("button", { name: /^Time range/ });
  await trigger.click();
  await el.getByLabel("Time zone").selectOption("America/New_York");
  await el.getByLabel("Start", { exact: true }).fill("2026-03-08T02:30");
  await button(el, "Apply range").click();
  await expect(el.getByRole("alert")).toContainText("does not exist");
  await expect(el.getByLabel("Start", { exact: true })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await el.getByRole("radio", { name: "Last hour" }).check();
  await expect(el.getByLabel("Start", { exact: true })).toHaveCount(0);
  await el
    .getByRole("combobox", { name: "Comparison" })
    .selectOption("previous");
  await button(el, "Apply range").click();
  await expect(page).toHaveURL(/compareFrom=/);
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveText("Time range Last hour America/New_York · compared");
  const p = new URL(page.url()).searchParams;
  expect(+p.get("to") - Number(p.get("from"))).toEqual(3600000);
  expect(p.get("compareTo")).toBe(p.get("from"));
  await page.reload();
  await expect(trigger).toContainText("America/New_York");
  await trigger.click();
  await expect(el.getByLabel("Time zone")).toHaveValue("America/New_York");
  await expect(
    el.getByRole("combobox", { name: "Comparison" }),
  ).toHaveValue("previous");
  await page.keyboard.press("Escape");
  await expect(el.getByLabel("Time zone")).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.mouse.click(5, 400);
  await expect(el.getByLabel("Time zone")).toHaveCount(0);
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
  const tooltip = el.locator(".nf-chart-tooltip");
  await expect(tooltip).toContainText("No sample");
  await slider.press("Escape");
  await expect(tooltip).toHaveCount(0);
  await slider.blur();
  const plot = await el.locator(".nf-plot").boundingBox();
  await page.mouse.move(plot.x + plot.width - 4, plot.y + 40);
  await expect(tooltip).toContainText("Mar 8, 2026, 07:55");
  await page.mouse.move(plot.x + plot.width / 2, plot.y - 60);
  await expect(tooltip).toHaveCount(0);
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
  await expect(el).toContainText("new records wait");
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
  await expect(el.locator('[data-nf-part="status-indicator"]')).toHaveText(
    "Disconnected",
  );
  await button(el, "Reconnect").click();
  await expect(el.getByRole("alert")).toHaveCount(0);
  await expect(el).toContainText("1 reconnect");
});
test("select nodes from the graph then drill through to trace and log", async ({
  page,
}) => {
  const el = await demo(page, "ServiceTopology");
  await el.locator(".nf-map button").nth(1).click();
  const delivery = el.getByRole("button", { name: /^Delivery/ });
  await expect(delivery).toHaveCount(1);
  await expect(delivery).toHaveAttribute("aria-pressed", "true");
  await expect(delivery).toContainText("Degraded");
  await el.getByRole("button", { name: /^Storage/ }).press("Enter");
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
test("log records share their columns, and reconnecting keeps the focus", async ({
  page,
}) => {
  const el = await demo(page, "LiveLogViewer");
  const left = (selector) =>
    el
      .locator(".nf-log>div>button>" + selector)
      .evaluateAll((nodes) =>
        [...new Set(nodes.map((node) => node.getBoundingClientRect().left))],
      );
  await el.getByLabel("Search logs").fill("e");
  expect(await left("time")).toHaveLength(1);
  expect(await left("b")).toHaveLength(1);
  expect(await left("span")).toHaveLength(1);
  await expect(el.getByText("WARN").first()).toHaveAttribute(
    "data-level",
    "warning",
  );
  await button(el, "Disconnect").click();
  await button(el, "Reconnect").press("Enter");
  await expect(button(el, "Pause")).toBeFocused();
});
test("the ruler, the lines and the bars of a trace share one scale", async ({
  page,
}) => {
  const el = await demo(page, "TraceWaterfall");
  for (const zoom of ["1", "4"]) {
    await el.getByLabel("Zoom").selectOption(zoom);
    const { tick, track, line, bar } = await el.evaluate((node) => {
      const box = (selector) =>
        node.querySelector(selector).getBoundingClientRect();
      const tick = node.querySelectorAll(".nf-ruler > div > span")[1];
      const { left, width } = tick.getBoundingClientRect();
      return {
        tick: { at: left + width / 2, ms: parseFloat(tick.textContent) },
        track: box("button .nf-track"),
        bar: box("button:nth-of-type(3) .nf-track i"),
        line: parseFloat(
          getComputedStyle(node.querySelector("button .nf-track"))
            .backgroundSize,
        ),
      };
    });
    const at = (ms) => track.left + (track.width * ms) / 486;
    expect(Math.abs(tick.at - at(tick.ms))).toBeLessThan(1);
    expect(line).toBeCloseTo((100 * tick.ms) / 486, 1);
    // Delivery starts at 72 ms.
    expect(Math.abs(bar.left - at(72))).toBeLessThan(1);
  }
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
  await expect(el.getByRole("group", { name: "msg_481" })).toContainText(
    "3 events",
  );
  await page.goBack();
  await expect(el.locator(".nf-json")).toContainText("Queued");
});
test("failed replay does not append, confirmed attempts have individual payloads", async ({
  page,
}) => {
  const el = await demo(page, "MessageInspector");
  await el.getByLabel("Simulate replay failure").check();
  await button(el, "Replay webhook").press("Enter");
  await expect(button(el, "Confirm replay")).toBeFocused();
  await button(el, "Cancel").press("Enter");
  await expect(button(el, "Replay webhook")).toBeFocused();
  await button(el, "Replay webhook").press("Enter");
  await button(el, "Confirm replay").press("Enter");
  await expect(button(el, "Confirm replay")).toBeFocused();
  await expect(el.getByRole("alert")).toContainText("not confirmed");
  await expect(el).toContainText("Webhook attempts (1)");
  await el.getByLabel("Simulate replay failure").uncheck();
  await button(el, "Confirm replay").click();
  await expect(el).toContainText("Webhook attempts (2)");
  await el.getByRole("button", { name: /Webhook #2/ }).click();
  await expect(el.locator(".nf-json")).toContainText("attempt");
  await expect(page).toHaveURL(/deliveryEvent=webhook/);
  await el.getByRole("tab", { name: "Payload" }).press("ArrowRight");
  await expect(el.getByRole("tab", { name: "Webhooks" })).toBeFocused();
  await expect(page).not.toHaveURL(/deliveryEvent/);
  await el.getByText("#1 · HTTP 503").click();
  await button(el, "Inspect payload").first().press("Enter");
  await expect(el.getByRole("tab", { name: "Payload" })).toBeFocused();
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
  await el.getByRole("tab", { name: "Headers" }).click();
  await expect(el.locator("pre")).toContainText("Message-ID");
  await button(page, "Activity log").click();
  await expect(page.getByRole("dialog")).toContainText("Replay webhook");
});
test("alert preview and destination validation", async ({ page }) => {
  const el = await demo(page, "AlertRuleEditor");
  await expect(el).toContainText("284 firing");
  await el.getByLabel("Missing data").selectOption("recover");
  await expect(el).toContainText("284 pending");
  await el.getByLabel("Destination").fill("invalid");
  await button(el, "Save rule").click();
  await expect(el.getByRole("alert")).toHaveText(/email address or an HTTPS/);
  await expect(el.getByLabel("Destination")).toBeFocused();
  await el.getByLabel("Destination").fill("ops@example.org");
  await expect(el.getByRole("alert")).toHaveCount(0);
  await el.getByLabel("Destination").press("Enter");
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
  await el.getByLabel("Search JSON").press("Enter");
  await expect(el.locator("output")).toContainText("2 of");
  await el.getByLabel("Search JSON").press("Shift+Enter");
  await expect(el.locator("output")).toContainText("1 of");
  await expect(button(el, "request Object · 2")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await el.getByLabel("Search JSON").fill("West");
  await button(el, "Copy path").click();
  expect(await page.evaluate(() => window.copied)).toBe('$["edge.route"][1]');
});
test("chart shows loading and empty states in place of the plot", async ({
  page,
}) => {
  const el = await demo(page, "ChartPanel");
  const panel = el.locator('[data-nf-part="chart-panel"]').nth(1);
  const data = el.getByLabel("Data", { exact: true });
  await data.selectOption("refresh");
  await expect(panel).toHaveAttribute("aria-busy", "true");
  await expect(panel.locator(".nf-plot")).toBeVisible();
  await data.selectOption("loading");
  await expect(panel.locator(".nf-skeleton")).toBeVisible();
  await expect(panel.getByRole("slider")).toHaveCount(0);
  await data.selectOption("empty");
  await expect(panel).toContainText("No samples in this period");
  await expect(button(panel, "Show table")).toHaveCount(0);
});
test("time range panel stays on a narrow page", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const el = await demo(page, "TimeRangePicker");
  await el.getByRole("button", { name: /^Time range/ }).click();
  const box = await el.getByRole("group", { name: "Time range" }).boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(375);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
});
