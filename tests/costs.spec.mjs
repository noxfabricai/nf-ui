import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { installContrast, setTheme } from "./contrast.mjs";

const next = "http://127.0.0.1:3217";
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const select = (scope, name) =>
  scope.getByRole("combobox", { name, exact: true });
const preview = async (page, name) => {
  await page.goto("/docs/reference.html#" + name);
  const el = page.locator("#" + name + " .preview");
  await el.scrollIntoViewIfNeeded();
  return el;
};
test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
});

test("three daily series work with the keyboard and without a legend", async ({
  page,
}) => {
  const el = await preview(page, "ChartPanel");
  const chart = el.locator(".nf-chart").nth(1);
  const slider = chart.getByRole("slider", {
    name: "Inspect Cache hit rate %",
  });
  await slider.focus();
  await slider.press("End");
  await expect(slider).toHaveAttribute(
    "aria-valuetext",
    /^Mar 8, 2026 · Frankfurt [\d.]+% · .* · Partial period$/,
  );
  for (const mode of ["line", "area", "bar"]) {
    await select(el, "Chart type").selectOption(mode);
    await expect(chart.locator(".nf-chart-legend .nf-key")).toHaveCount(4);
    // Each series has a dash, marker or pattern of its own.
    const looks = await chart
      .locator(".nf-chart-legend .nf-key")
      .evaluateAll((keys) =>
        keys
          .slice(0, 3)
          .map(
            (key) =>
              (key.querySelector("path")?.getAttribute("stroke-dasharray") ??
                "") + (key.querySelector("rect")?.getAttribute("fill") ?? ""),
          ),
      );
    expect(new Set(looks).size).toBe(3);
  }
  await select(el, "Legend").selectOption("none");
  await expect(chart.locator(".nf-chart-legend .nf-key")).toHaveCount(0);
  const toggle = button(
    el.locator('[data-nf-part="chart-panel"]').nth(1),
    "Show table",
  );
  await toggle.press("Enter");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  const table = chart.getByRole("table");
  await expect(table.getByRole("row")).toHaveCount(15);
  await expect(table).toContainText("No sample");
  await expect(table.getByRole("cell").first()).toHaveAttribute(
    "title",
    /^0\.\d+$/,
  );
});

for (const theme of ["light", "dark"])
  test(`charts and meters stay readable at 375px in ${theme}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await preview(page, "ChartPanel");
    await setTheme(page, theme);
    await installContrast(page);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(375);
    const charts = page.locator("#ChartPanel .nf-plot > svg");
    for (const plot of await charts.all())
      expect((await plot.boundingBox()).width).toBeGreaterThan(180);
    const ratios = await page
      .locator(":is(#ChartPanel, #CostExplorer) .nf-key :is(i, path)")
      .evaluateAll((nodes) =>
        nodes
          .filter(
            (n) => n.tagName === "path" && n.getAttribute("d") === "M-13 0h26",
          )
          .map((n) =>
            window.contrast(getComputedStyle(n).stroke, n.closest(".nf-box")),
          ),
      );
    expect(ratios.length).toBe(3);
    for (const ratio of ratios) expect(ratio).toBeGreaterThanOrEqual(3);
    const tracks = await page
      .locator("#UsageMeter .nf-meter")
      .evaluateAll((nodes) =>
        nodes.map((n) =>
          window.contrast(
            getComputedStyle(n).borderTopColor,
            n.closest(".nf-box"),
          ),
        ),
      );
    expect(tracks.length).toBe(4);
    for (const ratio of tracks) expect(ratio).toBeGreaterThanOrEqual(3);
  });

test("group, filter, compare and sort costs, then export the filtered rows", async ({
  page,
}) => {
  const el = await preview(page, "CostExplorer");
  const table = el.getByRole("table", { name: "Costs by Service" });
  await expect(table.getByRole("row")).toHaveCount(8);
  await expect(table).toContainText("-$120.00");
  await expect(table).toContainText("Estimated");
  await expect(el).toContainText("does not compare equal periods");
  const colorOf = (name) =>
    el
      .locator(".nf-key", { hasText: name })
      .first()
      .locator("i")
      .evaluate((i) => i.style.background);
  const before = await colorOf("Database");
  await select(el, "Service").selectOption("Database");
  await expect(table.getByRole("row")).toHaveCount(2);
  expect(await colorOf("Database")).toBe(before);
  await expect(el.locator(".nf-supporting[aria-live]").first()).toContainText("1 group");

  await select(el, "Service").selectOption("");
  await select(el, "Region").selectOption("eu-west");
  await select(el, "Group by").selectOption("project");
  const projects = el.getByRole("table", { name: "Costs by Project" });
  await expect(projects.getByRole("row")).toHaveCount(3);
  const compare = el.getByRole("checkbox", { name: /^Compare with Nov 1/ });
  await compare.press("Space");
  await expect(compare).not.toBeChecked();
  await expect(
    projects.getByRole("columnheader", { name: "Change" }),
  ).toHaveCount(0);
  await expect(el).not.toContainText("does not compare");
  await button(projects, "Project").click();
  await expect(projects.getByRole("row").nth(1)).toContainText("analytics");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    button(el, "Export costs").click(),
  ]);
  const lines = (await readFile(await download.path(), "utf8")).split("\r\n");
  expect(lines[0]).toContain("credits,net,estimated,has_estimate,partial");
  expect(lines.some((line) => /,analytics,USD,[\d.]+,-120,/.test(line))).toBe(
    true,
  );
  expect(lines.some((line) => line.endsWith(",true,false"))).toBe(true);
  expect(lines.some((line) => line.startsWith("comparison"))).toBe(false);
  await expect(el.getByText("Export ready")).toBeVisible();
});

test("failed loads and exports keep the costs and can be retried", async ({
  page,
}) => {
  const el = await preview(page, "CostExplorer");
  const fail = el.getByLabel("Simulate failures");
  await fail.check();
  await button(el, "Export costs").click();
  await expect(el.getByRole("alert")).toContainText("could not be exported");
  await select(el, "Period").selectOption("november");
  await expect(el.getByRole("alert")).toContainText("could not be loaded");
  await expect(select(el, "Period")).toHaveValue("december");
  await expect(el.getByRole("table")).toContainText("Compute");
  await fail.uncheck();
  await button(el, "Retry").click();
  await expect(el.getByRole("alert")).toHaveCount(0);
  await select(el, "Period").selectOption("november");
  await expect(el).toContainText("Nov 1, 2026 – Nov 30, 2026");
  await expect(el).not.toContainText("incomplete");
});

test("quota alerts keep focus and report a failed dismissal", async ({
  page,
}) => {
  const el = await preview(page, "QuotaAlerts");
  const region = el.getByRole("region", { name: "Quota alerts" });
  const dismiss = button(region, "Dismiss alert for Bandwidth");
  await expect(region.locator(".nf-notice")).toHaveCount(3);
  await el.getByLabel("Simulate dismissal failure").check();
  await dismiss.click();
  await expect(region.getByRole("alert")).toContainText("Try again");
  await el.getByLabel("Simulate dismissal failure").uncheck();
  await dismiss.press("Enter");
  await expect(region.locator(".nf-notice")).toHaveCount(2);
  await expect(region).toBeFocused();
});

test("a meter keeps its values and name when a refresh fails", async ({
  page,
}) => {
  const el = await preview(page, "UsageMeter");
  const meter = el.getByRole("meter", { name: "API requests" });
  await expect(meter).toHaveAttribute("aria-valuenow", "8420000");
  await expect(el.getByRole("meter")).toHaveCount(4);
  await button(el, "Failed").click();
  await expect(el.getByRole("alert")).toContainText("last known values");
  await expect(meter).toBeVisible();
  await button(el, "Retry").click();
  await expect(el.getByRole("alert")).toHaveCount(0);
});

for (const route of ["/costs", "/costs-classic"]) {
  test(`${route} shows costs and usage without JavaScript`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      await page.goto(next + route);
      await expect(page.getByRole("meter")).toHaveCount(4);
      await expect(page.getByText("No limit applies")).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Request more seats" }),
      ).toHaveAttribute("href", "/forms");
      await expect(
        page.getByRole("table", { name: "Costs by Service" }),
      ).toContainText("Compute");
    } finally {
      await context.close();
    }
  });
  test(`${route} hydrates in another zone and language`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      locale: "de-DE",
      timezoneId: "Asia/Tokyo",
    });
    try {
      const page = await context.newPage();
      const problems = [];
      page.on("pageerror", (e) => problems.push(e.message));
      page.on(
        "console",
        (m) => m.type() === "error" && problems.push(m.text()),
      );
      await page.goto(next + route, { waitUntil: "networkidle" });
      await select(page, "Group by").selectOption("region");
      await expect(
        page.getByRole("table", { name: "Costs by Region" }).getByRole("row"),
      ).toHaveCount(3);
      expect(problems).toEqual([]);
    } finally {
      await context.close();
    }
  });
}
