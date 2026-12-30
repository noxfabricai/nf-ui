import { test, expect } from "@playwright/test";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
async function demo(page, name) {
  await page.goto("/docs/reference.html#" + name);
  const el = page.locator("#" + name + " .preview");
  await el.scrollIntoViewIfNeeded();
  return el;
}
/** From now on, React starts its scheduled updates 60 ms late, as on a slow computer. */
const delayUpdates = (page) =>
  page.evaluate(() => {
    const send = MessagePort.prototype.postMessage;
    let last = 0;
    MessagePort.prototype.postMessage = function (...args) {
      const run = () => {
        last = performance.now();
        send.apply(this, args);
      };
      // The later parts of one long update are not delayed again.
      if (performance.now() - last > 20) setTimeout(run, 60);
      else run();
    };
  });
test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
});

test("reconnecting logs moves the focus to Pause, also after a late update", async ({
  page,
}) => {
  const el = await demo(page, "LiveLogViewer");
  await button(el, "Disconnect").click();
  await delayUpdates(page);
  await button(el, "Reconnect").press("Enter");
  await expect(button(el, "Reconnect")).toHaveCount(0);
  await expect(button(el, "Pause")).toBeFocused();
});

test("creating a resource moves the focus to the result, also after a late update", async ({
  page,
}) => {
  const el = await demo(page, "ResourceWizard");
  await el.getByLabel("Name").fill("api");
  await button(el, "Continue").click();
  await delayUpdates(page);
  await button(el, "Create resource").press("Enter");
  await expect(
    el.getByRole("group", { name: "Resource created" }),
  ).toBeFocused();
});

test("a saved form gives the focus back to its field, also after a late update", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:3217/budgets", {
    waitUntil: "networkidle",
  });
  await delayUpdates(page);
  const recipients = page.getByLabel("Recipients").first();
  await recipients.press("Enter");
  await expect(recipients).toBeDisabled();
  await expect(recipients).toBeEnabled();
  await expect(recipients).toBeFocused();
});

test("a late update does not take the focus from where people moved it", async ({
  page,
}) => {
  const el = await demo(page, "LiveLogViewer");
  const search = el.getByLabel("Search logs");
  await button(el, "Disconnect").click();
  await delayUpdates(page);
  await button(el, "Reconnect").press("Enter");
  await search.focus();
  await expect(button(el, "Reconnect")).toHaveCount(0);
  await expect(search).toBeFocused();
  // A press on an empty part of the page drops the focus on purpose.
  await button(el, "Disconnect").click();
  await button(el, "Reconnect").press("Enter");
  await expect(button(el, "Pause")).toBeFocused();
  await page.mouse.click(3, 400);
  await expect(button(el, "Pause")).not.toBeFocused();
  await page.evaluate(async () => {
    document.body.dataset.changed = "";
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
  });
  await expect(button(el, "Pause")).not.toBeFocused();
});
