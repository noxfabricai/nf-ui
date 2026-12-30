import { expect, test } from "@playwright/test";
import { installContrast, setTheme } from "./contrast.mjs";

const next = "http://127.0.0.1:3217";
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => {
    if (!/Simulated widget failure/.test(e.message)) throw e;
  });
});
const parts = (page) => {
  const board = page.getByRole("region", { name: "Production overview" });
  return {
    board,
    news: board.locator(":scope > [aria-live]"),
    editor: board.getByRole("group", {
      name: "Layout options for Production overview",
    }),
    widget: (name) => board.getByRole("group", { name, exact: true }),
    press: (name) =>
      board.getByRole("button", { name, exact: true }).press("Enter"),
    order: () =>
      board
        .locator("[data-widget]")
        .evaluateAll((nodes) => nodes.map((n) => n.dataset.widget)),
  };
};
const open = async (page, route) => {
  await page.goto(next + route, { waitUntil: "networkidle" });
  return parts(page);
};
const defaults = [
  "requests",
  "errors",
  "storage",
  "traffic",
  "latency",
  "deployments",
];
const width = async (locator) => (await locator.boundingBox()).width;

for (const route of ["/dashboard", "/dashboard-classic"]) {
  test("arrange, fail, save and reopen by keyboard on " + route, async ({
    page,
  }) => {
    const { board, news, editor, widget, press, order } = await open(
      page,
      route,
    );
    expect(await order()).toEqual(defaults);
    await press("Customize layout");
    await expect(editor).toBeFocused();

    // Moving keeps the focus on the same button, also at the end of the list.
    const later = board.getByRole("button", { name: "Move Storage later" });
    await later.focus();
    for (const position of [4, 5, 6]) {
      await page.keyboard.press("Enter");
      await expect(news).toHaveText(
        `Storage is now at position ${position} of 6.`,
      );
      await expect(later).toBeFocused();
    }
    await expect(later).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Enter");
    const moved = [
      "requests",
      "errors",
      "traffic",
      "latency",
      "deployments",
      "storage",
    ];
    expect(await order()).toEqual(moved);

    const before = await width(widget("Requests"));
    await board.getByLabel("Width of Requests").selectOption("6");
    await board.getByLabel("Height of Requests").selectOption("2");
    await expect(news).toHaveText(
      "Requests is now 6 columns wide and 2 rows high.",
    );
    expect(await width(widget("Requests"))).toBeGreaterThan(before * 1.9);

    await press("Hide Failed requests");
    await expect(widget("Failed requests")).toHaveCount(0);
    await expect(
      editor.getByRole("button", { name: "Add Failed requests" }),
    ).toBeFocused();
    await press("Add On call");
    await expect(widget("On call")).toBeFocused();
    await expect(page.getByText("Unsaved layout")).toBeVisible();

    // A failed save keeps the changes and gives the focus back.
    const fail = page.getByLabel("Simulate save failure");
    await fail.check();
    await press("Save layout");
    await expect(editor.getByRole("alert")).toContainText(
      "could not be saved",
    );
    await expect(
      editor.getByRole("button", { name: "Save layout" }),
    ).toBeFocused();
    await fail.uncheck();
    await press("Save layout");
    await expect(editor).toHaveCount(0);
    await expect(news).toHaveText("The layout was saved.");
    await expect(page.getByText("Saved revision: 1")).toBeVisible();

    await page.getByRole("button", { name: "Reopen dashboard" }).click();
    const saved = [...moved.filter((id) => id !== "errors"), "on-call"];
    expect(await order()).toEqual(saved);

    // Cancel drops a reset, and saving keeps it.
    await press("Customize layout");
    await press("Reset all layouts");
    expect(await order()).toEqual(defaults);
    await press("Cancel");
    expect(await order()).toEqual(saved);
    await expect(
      board.getByRole("button", { name: "Customize layout" }),
    ).toBeFocused();
    await press("Customize layout");
    await press("Reset all layouts");
    await press("Save layout");
    await expect(page.getByText("Saved revision: 2")).toBeVisible();
    expect(await order()).toEqual(defaults);
  });

  test("filters reach every widget and one failure stays alone on " + route, async ({
    page,
  }) => {
    const { board, widget } = await open(page, route);
    await page.getByLabel("Simulate widget failure").check();
    const latency = widget("Latency");
    await expect(latency.getByRole("alert")).toContainText(
      "could not be shown",
    );
    await expect(board.getByRole("alert")).toHaveCount(1);
    await board.getByLabel("Period").selectOption("week");
    for (const name of ["Requests", "Failed requests"])
      await expect(widget(name)).toContainText("Last 7 days");
    await expect(widget("Traffic")).toContainText("Dec 21");
    await board.getByLabel("Region").selectOption("us");
    await expect(widget("Failed requests")).toContainText("0.42%");
    await expect(widget("Recent deployments")).not.toContainText("EU West");
    await expect(latency.getByRole("alert")).toBeVisible();

    // Retry moves the focus to the widget, because the button goes away.
    await page.getByLabel("Simulate widget failure").uncheck();
    await latency.getByRole("button", { name: "Retry Latency" }).press("Enter");
    await expect(latency).toBeFocused();
    await expect(latency.getByRole("alert")).toHaveCount(0);
    await expect(latency).toContainText("95th percentile");
    await expect(latency).not.toContainText("EU West");
  });
}

test("new filters try a failed widget again", async ({ page }) => {
  const { board, widget } = await open(page, "/dashboard");
  const fail = page.getByLabel("Simulate widget failure");
  await fail.check();
  await expect(widget("Latency").getByRole("alert")).toBeVisible();
  await fail.uncheck();
  await expect(widget("Latency").getByRole("alert")).toBeVisible();
  await board.getByLabel("Region").selectOption("eu");
  await expect(widget("Latency")).toContainText("95th percentile");
});

test("move and resize with a pointer, and cancel with Escape", async ({
  page,
}) => {
  const { board, news, widget, press, order } = await open(page, "/dashboard");
  await press("Customize layout");
  const drag = async (name, part, to) => {
    const handle = widget(name).locator(".nf-dashboard-" + part);
    await handle.scrollIntoViewIfNeeded();
    const box = await handle.boundingBox();
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    const [toX, toY] = await to(x, y);
    await page.mouse.move(toX, toY, { steps: 6 });
  };
  const over = (name, share) => async () => {
    const box = await widget(name).boundingBox();
    return [box.x + box.width * share, box.y + 40];
  };
  await drag("Requests", "handle", over("Storage", 0.8));
  await expect(widget("Storage")).toHaveAttribute("data-drop", "after");
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(board.locator("[data-drop], [data-moving]")).toHaveCount(0);
  expect(await order()).toEqual(defaults);

  await drag("Requests", "handle", over("Storage", 0.8));
  await page.mouse.up();
  await expect(news).toHaveText("Requests is now at position 3 of 6.");
  expect((await order()).slice(0, 3)).toEqual(["errors", "storage", "requests"]);
  await drag("Requests", "handle", over("Failed requests", 0.2));
  await page.mouse.up();
  expect(await order()).toEqual(defaults);

  // One column is a twelfth of the grid, and one row is 96px and the gap.
  const column = (await width(board.locator(".nf-dashboard-grid"))) / 12;
  await drag("Traffic", "resize", (x, y) => [x - 2 * column, y + 108]);
  await expect(board.getByLabel("Width of Traffic")).toHaveValue("4");
  await expect(board.getByLabel("Height of Traffic")).toHaveValue("4");
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(board.getByLabel("Width of Traffic")).toHaveValue("6");
  await drag("Traffic", "resize", (x, y) => [Math.max(1, x - 9 * column), y]);
  await page.mouse.up();
  await expect(news).toHaveText(
    "Traffic is now 3 columns wide and 3 rows high.",
  );
});

test("each width keeps its own layout and reset", async ({ page }) => {
  const { board, news, press, order } = await open(page, "/dashboard");
  const screen = board.getByLabel("Layout for");
  const grid = board.locator(".nf-dashboard-grid");
  const columns = () =>
    grid.evaluate(
      (n) => getComputedStyle(n).gridTemplateColumns.split(" ").length,
    );
  await press("Customize layout");
  await screen.selectOption("narrow");
  await expect.poll(columns).toBe(2);
  await press("Move Failed requests earlier");
  await screen.selectOption("medium");
  await expect.poll(columns).toBe(6);
  expect(await order()).toEqual(defaults);
  await press("Save layout");
  await expect(page.getByText("Saved revision: 1")).toBeVisible();
  await expect.poll(columns).toBe(12);
  expect(await order()).toEqual(defaults);

  await page.setViewportSize({ width: 375, height: 800 });
  await expect.poll(columns).toBe(2);
  const swapped = ["errors", "requests", ...defaults.slice(2)];
  await expect.poll(order).toEqual(swapped);
  await press("Customize layout");
  await expect(screen).toHaveValue("narrow");
  await expect(screen.locator("option:disabled")).toHaveCount(2);
  await press("Reset this layout");
  await expect(news).toHaveText("Small screens: the default layout is back.");
  expect(await order()).toEqual(defaults);
});

test("a change from another tab is pointed out before it is replaced", async ({
  page,
}) => {
  const { editor, press, order } = await open(page, "/dashboard");
  await press("Customize layout");
  await press("Move Requests later");
  await page.getByRole("button", { name: "Save in another tab" }).click();
  await expect(editor.getByRole("alert")).toContainText("changed elsewhere");
  expect((await order())[0]).toBe("errors");
  await press("Save layout");
  await expect(page.getByText("Saved revision: 2")).toBeVisible();
  expect((await order())[0]).toBe("errors");
});

test("the first paint fits a phone without scripts", async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 375, height: 800 },
  });
  const page = await context.newPage();
  await page.goto(next + "/dashboard");
  const { widget } = parts(page);
  const small = await widget("Requests").boundingBox();
  const beside = await widget("Failed requests").boundingBox();
  expect(beside.y).toBe(small.y);
  expect(await width(widget("Traffic"))).toBeGreaterThan(small.width * 1.9);
  await context.close();
});

for (const theme of ["light", "dark"])
  test(`the layout editor stays readable at 375px in ${theme}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/docs/reference.html#DashboardBuilder");
    await setTheme(page, theme);
    await installContrast(page);
    const { board, press } = parts(page);
    await press("Customize layout");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(375);
    const ratios = await board
      .locator(":is(button, select, label, h2, h3, .nf-supporting)")
      .evaluateAll((nodes) =>
        nodes
          .filter((n) => n.textContent.trim())
          .map((n) => [
            n.textContent,
            window.contrast(getComputedStyle(n).color, n),
          ]),
      );
    expect(ratios.length).toBeGreaterThan(30);
    expect(ratios.filter(([, ratio]) => ratio < 4.5)).toEqual([]);
  });
