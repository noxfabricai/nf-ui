import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import {
  DashboardBuilder,
  DataTable,
  Inbox,
  Skeleton,
  Theme,
} from "@noxfabric/ui";

const styles = readFileSync(
  new URL("../packages/ui/dist/styles.css", import.meta.url),
  "utf8",
);
const layered = readFileSync(
  new URL("../packages/ui/dist/styles.layer.css", import.meta.url),
  "utf8",
);

test("host utilities override nf-ui in the documented layer order", async ({ page }) => {
  await page.setContent(`
    <style>
      @layer theme, base, nf-ui, components, utilities;
      ${layered}
      @layer utilities {
        [data-nf-part="panel"] { border-radius: 12px; }
      }
    </style>
    <div class="nf-root" data-theme="light">
      <section class="nf-box nf-panel" data-nf-part="panel">Overview</section>
    </div>
  `);
  const panel = page.locator('[data-nf-part="panel"]');
  await expect(panel).toHaveCSS("border-radius", "12px");
  await expect(panel).toHaveCSS("border-top-style", "solid");
});

test("links and buttons have the same height without a CSS reset", async ({ page }) => {
  for (const density of ["comfortable", "compact"])
    for (const size of ["medium", "small"]) {
      await page.setContent(`
        <style>${styles}</style>
        <div class="nf-root" data-theme="light" data-density="${density}">
          <a class="nf-button" data-size="${size}" href="#docs">Docs</a>
          <button class="nf-button" data-size="${size}">Save</button>
        </div>
      `);
      const [link, button] = await page
        .locator(".nf-button")
        .evaluateAll((nodes) => nodes.map((node) => node.offsetHeight));
      expect(link, density + " " + size).toBe(button);
    }
});

const table = (rows, fields) =>
  h(DataTable, {
    label: "Emails",
    mode: "unpaged",
    rowKey: "id",
    rows,
    columns: fields.map((field) => ({ field, label: field })),
  });
const manyRows = Array.from({ length: 60 }, (_, i) => ({
  id: String(i),
  a: "a",
  b: null,
}));
const scrollArea = '[data-nf-part="data-table-scroll"]';
// Each one has hidden text outside the visible part of its scroll area.
for (const [name, width, scroller, element] of [
  [
    "an empty value in the last column",
    390,
    scrollArea,
    table([{ id: "1", a: "a", b: "b", c: "c", d: null }], ["a", "b", "c", "d"]),
  ],
  ["empty values in many rows", 1280, scrollArea, table(manyRows, ["a", "b"])],
  [
    "unread counts of many mail folders",
    1280,
    ".nf-mail-folders",
    h(Inbox, {
      folders: Array.from({ length: 80 }, (_, i) => ({
        id: "folder-" + i,
        label: "Folder " + i,
        unread: 1,
      })),
      mail: [],
      query: {
        folder: "folder-0",
        search: "",
        filters: [],
        sort: "newest",
        page: 1,
      },
      onQueryChange() {},
    }),
  ],
  [
    "hidden text in a wide widget",
    390,
    ".nf-dashboard-body",
    h(DashboardBuilder, {
      title: "Overview",
      filters: {},
      widgets: [
        {
          id: "wide",
          title: "Wide",
          render: () =>
            h(
              "div",
              {
                style: {
                  display: "flex",
                  justifyContent: "flex-end",
                  width: 900,
                },
              },
              h(Skeleton, { label: "Loading chart" }),
            ),
        },
      ],
    }),
  ],
])
  test(`${name} cannot make the page scroll`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.setContent(
      `<!doctype html><style>${styles}</style>` +
        render(h(Theme, null, element)),
    );
    const extra = (node) => [
      node.scrollWidth - node.clientWidth,
      node.scrollHeight - node.clientHeight,
    ];
    expect(await page.locator("html").evaluate(extra)).toEqual([0, 0]);
    // The content does scroll inside its own area.
    expect(
      Math.max(...(await page.locator(scroller).evaluate(extra))),
    ).toBeGreaterThan(100);
  });

test("screen readers get a name for an empty value", async ({ page }) => {
  await page.setContent(
    `<style>${styles}</style>` +
      render(h(Theme, null, table([{ id: "1", a: null }], ["a"]))),
  );
  await expect(
    page.getByRole("cell", { name: "No value", exact: true }),
  ).toHaveCount(1);
});

for (const url of [
  "http://127.0.0.1:3217/budgets",
  "http://127.0.0.1:3217/budgets-classic",
  "/docs/reference.html#BudgetManager",
])
  test(`host attributes reach the root of a component on ${url}`, async ({ page }) => {
    const problems = [];
    page.on("console", (message) => {
      // React reports a difference between the server and the client here.
      if (/react|hydrat/i.test(message.text())) problems.push(message.text());
    });
    await page.goto(url);
    const budget = page.getByTestId("dark-budget");
    await expect(budget).toHaveAttribute("data-nf-part", "panel");
    await expect(budget).toHaveAttribute("data-team", "platform");
    await expect(budget).toHaveClass(/nf-panel .*budget-card/);
    await expect(budget).toHaveCSS("border-radius", "12px");
    await expect(budget).toHaveAccessibleDescription(
      "Budgets cover the whole team.",
    );
    // Its own behavior still works.
    await budget.getByLabel("Alert threshold").fill("110");
    await budget.getByLabel("Alert threshold").press("Enter");
    await expect(budget.getByLabel("Alert threshold")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(problems).toEqual([]);
  });
