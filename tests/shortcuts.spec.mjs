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
const parts = (page) => {
  const region = page.getByRole("region", { name: "Keyboard shortcuts" });
  return {
    region,
    ran: page.getByText(/^(Ran: |No shortcut was used)/),
    search: page.getByRole("textbox", { name: "Search" }),
    news: region.locator(":scope > [aria-live]"),
    row: (name) => region.getByRole("listitem", { name, exact: true }),
    change: (name) => button(region, "Change keys: " + name),
    reset: (name) => button(region, "Reset: " + name),
    use: (name) => region.getByRole("switch", { name: "Use: " + name }),
    keys: (name) =>
      region.getByRole("textbox", { name: "New keys: " + name, exact: true }),
  };
};
const open = async (page, route = "/shortcuts") => {
  await page.goto(next + route, { waitUntil: "networkidle" });
  return parts(page);
};

for (const route of ["/shortcuts", "/shortcuts-classic"])
  test("people change, use and reset keys on " + route, async ({ page }) => {
    const { ran, news, row, change, reset, keys } = await open(page, route);
    await page.keyboard.press("c");
    await expect(ran).toHaveText("Ran: Create a deployment (1)");
    await change("Create a deployment").press("Enter");
    const field = keys("Create a deployment");
    await expect(field).toBeFocused();
    await page.keyboard.press("Control+Shift+y");
    await expect(news).toHaveText(
      "Create a deployment: the keys are now Ctrl+Shift+Y",
    );
    await expect(change("Create a deployment")).toBeFocused();
    await expect(row("Create a deployment")).toContainText("Default: C");
    // The press that set the keys did not run them, and the old ones are free.
    await page.keyboard.press("c");
    await expect(ran).toHaveText("Ran: Create a deployment (1)");
    await page.keyboard.press("Control+Shift+y");
    await expect(ran).toHaveText("Ran: Create a deployment (2)");
    await reset("Create a deployment").press("Enter");
    await expect(news).toHaveText("Create a deployment: the default is back. C");
    await expect(change("Create a deployment")).toBeFocused();
    await expect(reset("Create a deployment")).toHaveCount(0);
    await page.keyboard.press("c");
    await expect(ran).toHaveText("Ran: Create a deployment (3)");
  });

test("keys in use are moved on purpose or not at all", async ({ page }) => {
  const { region, ran, news, row, change, reset, use, keys } =
    await open(page);
  await change("Create a deployment").press("Enter");
  const field = keys("Create a deployment");
  await page.keyboard.press("j");
  await expect(region.getByRole("alert")).toHaveText(
    "J is already used by: Next deployment, Next error. Using it here removes it there.",
  );
  await expect(field).toHaveAccessibleDescription(/already used by/);
  await expect(field).toHaveValue("J");
  await page.keyboard.press("Escape");
  await expect(change("Create a deployment")).toBeFocused();
  await expect(row("Create a deployment")).not.toContainText("Default");

  await page.keyboard.press("Enter");
  for (const [press, problem, value] of [
    ["Control+e", "Ctrl+E is fixed for: Search commands. Press other keys.", "Ctrl+E"],
    ["Enter", "Hold Ctrl or Alt together with Enter.", "Enter"],
    ["Control+c", "Ctrl+C is needed by the browser. Press other keys.", "Ctrl+C"],
    ["Meta+k", "These keys cannot be used. Press other keys.", ""],
  ]) {
    await page.keyboard.press(press);
    await expect(region.getByRole("alert")).toHaveText(problem);
    await expect(field).toHaveValue(value);
    await expect(button(region, "Use here instead")).toHaveCount(0);
  }
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.press("j");
  // Tab leaves the field, so the keyboard is never trapped.
  await page.keyboard.press("Tab");
  await expect(button(region, "Cancel")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(region, "Use here instead")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(change("Create a deployment")).toBeFocused();
  await expect(row("Next deployment")).toContainText("No keys");
  await expect(row("Next error")).toContainText("No keys");
  await expect(news).toContainText("the keys are now J");
  await page.keyboard.press("j");
  await expect(ran).toHaveText("Ran: Create a deployment (1)");

  // A reset or a shortcut that is turned on again asks too.
  await reset("Next deployment").press("Enter");
  await expect(region.getByRole("alert")).toContainText(
    "J is already used by: Create a deployment.",
  );
  await expect(keys("Next deployment")).toBeFocused();
  await button(region, "Cancel").press("Enter");
  await use("Create a deployment").press("Space");
  await expect(use("Create a deployment")).not.toBeChecked();
  await reset("Next deployment").press("Enter");
  await expect(reset("Next deployment")).toHaveCount(0);
  await use("Create a deployment").press("Space");
  await expect(region.getByRole("alert")).toContainText("Next deployment");
  await expect(change("Next deployment")).toBeVisible();
});

test("scopes, typing, modals and other handlers keep their keys", async ({
  page,
}) => {
  const { ran, search } = await open(page);
  await page.keyboard.press("j");
  await expect(ran).toHaveText("Ran: Next deployment (1)");
  await page.keyboard.press("f");
  await expect(ran).toHaveText("Ran: Next deployment (1)");
  await page.getByRole("tab", { name: "Logs" }).press("Enter");
  await page.keyboard.press("j");
  await expect(ran).toHaveText("Ran: Next error (2)");

  await search.pressSequentially("jcf");
  await page.keyboard.press("Control+Shift+l");
  await expect(search).toHaveValue("jcf");
  await expect(ran).toHaveText("Ran: Next error (2)");
  await page.keyboard.press("Control+s");
  await expect(ran).toHaveText("Ran: Save changes (3)");

  await page.getByRole("tab", { name: "Logs" }).focus();
  await page.keyboard.press("Control+e");
  const dialog = page.getByRole("dialog", { name: "Commands" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).focus();
  await page.keyboard.press("c");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(ran).toHaveText("Ran: Save changes (3)");

  // Holding a key runs it once, and keeps it from the browser each time.
  const stopped = await page.evaluate(() => {
    const press = (init) => {
      const event = new KeyboardEvent("keydown", {
        key: "f",
        code: "KeyF",
        bubbles: true,
        cancelable: true,
        ...init,
      });
      document.body.dispatchEvent(event);
      return event.defaultPrevented;
    };
    return [press(), press({ repeat: true }), press({ isComposing: true })];
  });
  expect(stopped).toEqual([true, true, false]);
  await expect(ran).toHaveText("Ran: Follow new lines (4)");
  await page.evaluate(() =>
    document.body.addEventListener("keydown", (e) => e.preventDefault()),
  );
  await page.keyboard.press("c");
  await expect(ran).toHaveText("Ran: Follow new lines (4)");
});

test("shortcuts stay off until they are turned on or reset", async ({
  page,
}) => {
  const { region, ran, news, use, change } = await open(page);
  const all = region.getByRole("switch", { name: "Use keyboard shortcuts" });
  const resetAll = button(region, "Reset all");
  await expect(resetAll).toHaveAttribute("aria-disabled", "true");
  await use("Create a deployment").press("Space");
  await expect(news).toHaveText("Turned off: Create a deployment");
  await expect(use("Create a deployment")).toBeFocused();
  await page.keyboard.press("c");
  await expect(ran).toHaveText("No shortcut was used yet.");
  await all.press("Space");
  await expect(news).toHaveText("Keyboard shortcuts are off.");
  await page.keyboard.press("j");
  await page.keyboard.press("Control+s");
  await expect(ran).toHaveText("No shortcut was used yet.");
  await page.keyboard.press("Control+e");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");

  await all.press("Space");
  await expect(news).toHaveText("Keyboard shortcuts are on.");
  await change("Next deployment").press("Enter");
  await page.keyboard.press("n");
  await expect(news).toContainText("the keys are now N");
  await resetAll.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Reset all shortcuts?" });
  await button(dialog, "Reset all").press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(resetAll).toBeFocused();
  await expect(news).toHaveText("All shortcuts have their default keys.");
  await expect(use("Create a deployment")).toBeChecked();
  await page.keyboard.press("j");
  await expect(ran).toHaveText("Ran: Next deployment (1)");
});

test("a failed save keeps the old keys, and failed loading protects them", async ({
  page,
}) => {
  const { region, ran, row, change, use } = await open(page);
  const text = "The change could not be saved. Try again.";
  await box(page, "Simulate save failure").check();
  await change("Create a deployment").press("Enter");
  await page.keyboard.press("n");
  await expect(row("Create a deployment").getByRole("alert")).toHaveText(text);
  await expect(change("Create a deployment")).toBeFocused();
  await page.keyboard.press("n");
  await expect(ran).toHaveText("No shortcut was used yet.");
  await page.keyboard.press("c");
  await expect(ran).toHaveText("Ran: Create a deployment (1)");
  await use("Next deployment").press("Space");
  await expect(row("Next deployment").getByRole("alert")).toHaveText(text);
  await expect(use("Next deployment")).toBeChecked();
  await box(page, "Simulate save failure").uncheck();
  await use("Next deployment").press("Space");
  await expect(use("Next deployment")).not.toBeChecked();
  await expect(region.getByRole("alert")).toHaveCount(0);

  await box(page, "Simulate save failure").check();
  await button(region, "Reset all").press("Enter");
  const dialog = page.getByRole("dialog");
  await button(dialog, "Reset all").press("Enter");
  await expect(dialog.getByRole("alert")).toHaveText(text);
  await button(dialog, "Cancel").press("Enter");
  await expect(button(region, "Reset all")).toBeFocused();

  await box(page, "Simulate a failed request").check();
  await expect(region.getByRole("alert")).toContainText("could not be loaded");
  await expect(region.getByRole("switch")).toHaveCount(0);
  await expect(change("Create a deployment")).toHaveCount(0);
  await button(region, "Retry").click();
  await expect(change("Create a deployment")).toBeVisible();
  await box(page, "Simulate loading").check();
  await expect(region).toHaveAttribute("aria-busy", "true");
  await box(page, "Read-only").check();
  await expect(row("Next deployment")).toContainText("Off");
  await expect(region.getByRole("button")).toHaveCount(0);
});

test("changes made during a save are all kept", async ({ page }) => {
  const { region, news, row, use, change } = await open(page);
  await use("Next deployment").press("Space");
  await use("Previous deployment").press("Space");
  await use("Previous deployment").press("Space");
  await change("Roll back").press("Enter");
  await page.keyboard.press("x");
  await expect(use("Next deployment")).not.toBeChecked();
  await expect(news).toHaveText("Roll back: the keys are now X");
  await expect(region).not.toHaveAttribute("aria-busy", "true");
  await expect(use("Next deployment")).not.toBeChecked();
  await expect(use("Previous deployment")).toBeChecked();
  await expect(row("Roll back")).toContainText("Default: Shift+R");
});

test("Apple devices use Command and show its symbol", async ({ browser }) => {
  const context = await browser.newContext();
  await context.addInitScript(() =>
    Object.defineProperty(navigator, "platform", { get: () => "MacIntel" }),
  );
  const page = await context.newPage();
  const { ran, row, change, news } = await open(page);
  await expect(row("Save changes")).toContainText("⌘");
  await page.keyboard.press("Meta+s");
  await expect(ran).toHaveText("Ran: Save changes (1)");
  await page.keyboard.press("Control+s");
  await expect(ran).toHaveText("Ran: Save changes (1)");
  await change("Roll back").press("Enter");
  await page.keyboard.press("Meta+Shift+u");
  await expect(news).toHaveText("Roll back: the keys are now Command+Shift+U");
  await context.close();
});

for (const theme of ["light", "dark"])
  for (const density of ["comfortable", "compact"])
    test(`shortcuts stay readable at 375px in ${theme} ${density}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 375, height: 800 });
      await page.goto("/docs/reference.html#ShortcutManager");
      await setTheme(page, theme);
      await page.evaluate((value) => {
        document.querySelector(".site").dataset.density = value;
      }, density);
      await installContrast(page);
      const { region, change, use } = parts(page.locator("#ShortcutManager"));
      await change("Clear the view").press("Enter");
      await page.keyboard.press("Control+Shift+k");
      await use("Next error").press("Space");
      await expect(use("Next error")).not.toBeChecked();
      await expect(region).not.toHaveAttribute("aria-busy", "true");
      // The controls of a changed shortcut stay on one line.
      // Measured in one step, as the page can still scroll in between.
      const [a, b] = await change("Clear the view").evaluate(
        (node, other) =>
          [node, other].map((item) => item.getBoundingClientRect().toJSON()),
        await use("Clear the view").elementHandle(),
      );
      expect(b.x).toBeGreaterThan(a.x + a.width);
      expect(Math.abs(a.y + a.height / 2 - b.y - b.height / 2)).toBeLessThan(2);
      await change("Create a deployment").press("Enter");
      await page.keyboard.press("k");
      await expect(region.getByRole("alert")).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(375);
      const ratios = await region
        .locator(":is(h2, h3, div, span, kbd, label, button)")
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
