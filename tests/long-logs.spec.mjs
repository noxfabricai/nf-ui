import { test, expect } from "@playwright/test";
import axe from "axe-core";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
/** The records on the page, as positions in the whole log. */
const positions = (log) =>
  log
    .locator("> [data-row]")
    .evaluateAll((nodes) => nodes.map((node) => Number(node.dataset.row)));
const record = (log, position) =>
  log.locator(`> [data-row="${position}"] > button`);
/**
 * The record at the top edge and its distance from it. After a long way the
 * records appear a frame later, so this waits for one that is in view.
 */
const reading = (log) =>
  log.evaluate(async (el) => {
    for (;;) {
      const box = el.getBoundingClientRect(),
        top = box.top + el.clientTop;
      for (const node of el.querySelectorAll(":scope > [data-row]")) {
        const row = node.getBoundingClientRect();
        if (row.bottom > top + 1 && row.top < top + 5)
          return { row: Number(node.dataset.row), y: Math.round(row.top - top) };
      }
      await new Promise(requestAnimationFrame);
    }
  });
const atEnd = (log) =>
  log.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop < 2);
/** Every part of the visible area shows a record. */
const covered = (log) =>
  log.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return [0.05, 0.35, 0.65, 0.95].every((part) =>
      document
        .elementFromPoint(box.left + 60, box.top + box.height * part)
        ?.closest("[data-row]"),
    );
  });
const frames = (page) =>
  page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );

let errors;
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(() => expect(errors).toEqual([]));

async function open(page) {
  await page.goto("/docs/reference.html#LiveLogViewer");
  const demo = page.locator("#LiveLogViewer .preview");
  await button(demo, "10,000 entries").click();
  await expect(demo).toContainText("10000 shown");
  await demo.locator(".nf-log").scrollIntoViewIfNeeded();
  return { demo, log: demo.locator(".nf-log") };
}

test("a long log has only the records near the visible area on the page", async ({
  page,
}) => {
  const { log } = await open(page);
  await expect(record(log, 9999)).toBeInViewport();
  for (const part of [1, 0.5, 0.123, 0]) {
    await log.evaluate((el, part) => {
      el.scrollTop = el.scrollHeight * part;
    }, part);
    await expect.poll(() => covered(log)).toBe(true);
    const rows = await positions(log);
    expect(rows.length).toBeLessThan(150);
    expect(rows).toEqual([...rows].sort((a, b) => a - b));
    expect(rows[0]).toBe(0);
    expect(rows.at(-1)).toBe(9999);
  }
});

test("a long log follows new records, waits while paused and catches up", async ({
  page,
}) => {
  const { demo, log } = await open(page);
  await button(demo, "Stream 30 entries").click();
  await expect(demo).toContainText("30 dropped");
  await expect(record(log, 9999)).toContainText("request 10029");
  expect(await atEnd(log)).toBe(true);
  await expect(demo).toContainText("Live");

  await log.hover();
  await page.mouse.wheel(0, -4000);
  await expect(demo).toContainText("new records wait");
  await frames(page);
  const before = await reading(log);
  await button(demo, "Stream 30 entries").click();
  await frames(page);
  expect(await reading(log)).toEqual(before);

  await button(demo, "Resume").click();
  await expect(record(log, 9999)).toContainText("request 10059");
  expect(await atEnd(log)).toBe(true);
});

test("records of different heights do not move the text while scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 700, height: 900 });
  const { log } = await open(page);
  await log.evaluate((el) => (el.scrollTop = el.scrollHeight / 2));
  await frames(page);
  // Upwards, so that unmeasured records appear above the text.
  for (let i = 0; i < 25; i++) {
    const moved = await log.evaluate(async (el) => {
      const rows = [...el.querySelectorAll(":scope > [data-row]")];
      const top = el.getBoundingClientRect().top;
      const node = rows.find((row) => row.getBoundingClientRect().top >= top);
      const from = node.getBoundingClientRect().top;
      el.scrollTop -= 90;
      await new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      );
      return node.isConnected && node.getBoundingClientRect().top - from;
    });
    expect(Math.abs(moved - 90)).toBeLessThan(2);
  }
  // Another width wraps the text anew and keeps the record.
  const { row } = await reading(log);
  await page.setViewportSize({ width: 1200, height: 900 });
  await frames(page);
  expect((await reading(log)).row).toBe(row);
  await log.scrollIntoViewIfNeeded();
  expect(await covered(log)).toBe(true);
});

test("Tab goes through the records of a long log in order from both ends", async ({
  page,
}) => {
  const { demo, log } = await open(page);
  await log.focus();
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    await expect(record(log, i)).toBeFocused();
  }
  await expect(record(log, 59)).toBeInViewport();
  await expect(demo).toContainText("Paused");
  // The focus stays on its record while that is out of view.
  await log.evaluate((el) => (el.scrollTop = el.scrollHeight / 2));
  await expect.poll(() => covered(log)).toBe(true);
  await expect(record(log, 59)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(record(log, 58)).toBeFocused();
  await expect(record(log, 58)).toBeInViewport();

  await record(log, 9999).focus();
  for (let i = 9998; i > 9970; i--) {
    await page.keyboard.press("Shift+Tab");
    await expect(record(log, i)).toBeFocused();
  }
});

test("an open record of a long log keeps its state out of view", async ({
  page,
}) => {
  const { log } = await open(page);
  await log.evaluate((el) => (el.scrollTop = el.scrollHeight / 2));
  await frames(page);
  const { row } = await reading(log);
  await record(log, row + 2).click();
  const search = log.getByLabel("Search JSON");
  await search.fill("East");
  await log.evaluate((el) => (el.scrollTop = 0));
  await expect(record(log, 1)).toBeInViewport();
  await expect(search).toHaveValue("East");

  // Closing it from far below must not move the text.
  await log.evaluate((el) => (el.scrollTop = el.scrollHeight * 0.8));
  await expect.poll(() => covered(log)).toBe(true);
  const other = (await reading(log)).row + 3;
  const top = () =>
    record(log, other).evaluate((node) => node.getBoundingClientRect().top);
  const before = await top();
  await record(log, other).click();
  await expect(record(log, other)).toHaveAttribute("aria-expanded", "true");
  await expect(log.locator(".nf-log-detail")).toHaveCount(1);
  expect(Math.abs((await top()) - before)).toBeLessThan(2);
});

test("searching a long log finds records that are not on the page", async ({
  page,
}) => {
  const { demo, log } = await open(page);
  const search = demo.getByLabel("Search logs");
  await search.fill("request 4321");
  await expect(demo).toContainText("1 shown");
  await expect(log.locator("mark")).toHaveText("request 4321");
  await search.fill("retry");
  await expect(demo).toContainText("2500 shown");
  expect((await positions(log)).length).toBeLessThan(150);
  await expect(log.locator("mark").first()).toHaveText("Retry");
  await search.fill("");
  await expect(demo).toContainText("10000 shown");
  expect(await atEnd(log)).toBe(true);
});

test("copied text of a long log has every selected record", async ({
  page,
}) => {
  const { demo, log } = await open(page);
  await button(demo, "Pause").click();
  const numbers = () =>
    page.evaluate(() =>
      [...getSelection().toString().matchAll(/ · request (\d+)/g)].map(
        (match) => Number(match[1]),
      ),
    );
  // Starts in one record and ends in another that was not on the page then.
  await log.evaluate((el) => (el.scrollTop = el.scrollHeight / 2));
  await frames(page);
  const from = (await reading(log)).row + 1;
  await record(log, from).evaluate((node) =>
    getSelection().setBaseAndExtent(node.firstChild, 0, node.firstChild, 0),
  );
  await log.evaluate((el) => (el.scrollTop += 6000));
  await expect.poll(async () => (await reading(log)).row).toBeGreaterThan(from + 100);
  const to = (await reading(log)).row + 1;
  await record(log, to).evaluate((node) =>
    getSelection().extend(node, node.childNodes.length),
  );
  const range = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  await expect.poll(numbers).toEqual(range);
  // Scrolling away keeps the selection.
  await log.evaluate((el) => (el.scrollTop = 0));
  await frames(page);
  expect(await numbers()).toEqual(range);

  await log.focus();
  await page.keyboard.press("ControlOrMeta+a");
  await expect.poll(async () => (await numbers()).length).toBe(10000);
  await page.evaluate(() => getSelection().removeAllRanges());
  await expect
    .poll(async () => (await positions(log)).length)
    .toBeLessThan(150);
});

test("a screen reader finds the way to records that are not on the page", async ({
  page,
}) => {
  const { log } = await open(page);
  const gap = log.getByRole("group");
  await expect(gap).toHaveCount(1);
  await expect(gap).toHaveAccessibleName(/^Records 2 to 99\d\d$/);
  await page.addScriptTag({ content: axe.source });
  const violations = await log.evaluate(async (el) => {
    const result = await window.axe.run(el);
    return result.violations.map((violation) => violation.id);
  });
  expect(violations).toEqual([]);
  // A screen reader activates a control without the pointer.
  const activate = (control) => control.evaluate((node) => node.click());
  await activate(gap.getByRole("button", { name: "Go to record 2", exact: true }));
  await expect(record(log, 1)).toBeFocused();
  await expect(record(log, 1)).toBeInViewport();
  await expect(record(log, 0)).toBeInViewport();
  // Upwards from the end, the other button continues with the record above.
  const name = await gap.last().getAttribute("aria-label");
  const last = Number(name.split(" to ")[1]);
  await activate(gap.last().getByRole("button").last());
  await expect(record(log, last - 1)).toBeFocused();
  await expect(record(log, last - 1)).toBeInViewport();
});
