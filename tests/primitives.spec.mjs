import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { installContrast, setTheme } from "./contrast.mjs";

const next = "http://127.0.0.1:3217";
const tallFont =
  "data:font/woff2;base64," +
  readFileSync(
    new URL(
      "../node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2",
      import.meta.url,
    ),
    "base64",
  );
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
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

for (const javaScriptEnabled of [true, false])
  test(`a server action returns linked errors, then saves, with JavaScript ${javaScriptEnabled ? "on" : "off"}`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled });
    try {
      const page = await context.newPage();
      await page.goto(next + "/forms", { waitUntil: "networkidle" });
      const name = page.getByRole("textbox", { name: "Name", exact: true });
      const url = page.getByRole("textbox", { name: "Endpoint URL" });
      await name.fill("Order events");
      await url.fill("http://hooks.example.com");
      await page.getByLabel("Region").selectOption("us-east");
      await page.getByRole("switch", { name: "Retry failed" }).uncheck();
      await name.press("Enter");
      await expect(url).toHaveAttribute("aria-invalid", "true");
      await expect(url).toHaveAccessibleDescription(
        "Events are sent here as POST requests. Use an address that starts with https://",
      );
      await expect(
        page.getByRole("radiogroup", { name: "Plan" }),
      ).toHaveAccessibleDescription("Choose a plan");
      await expect(
        page.getByRole("checkbox", { name: "I accept" }),
      ).toHaveAccessibleDescription("Accept the terms to continue");
      // Submitted values survive the round trip.
      await expect(name).toHaveValue("Order events");
      await expect(page.getByLabel("Region")).toHaveValue("us-east");
      await expect(page.getByRole("switch")).not.toBeChecked();
      await url.fill("https://hooks.example.com");
      await page.getByRole("radio", { name: "Business" }).check();
      await page.getByRole("checkbox", { name: "I accept" }).check();
      await button(page, "Save endpoint").click();
      await expect(
        page.getByText("Order events · us-east · business · retries off"),
      ).toBeVisible();
      await expect(page.locator("[aria-invalid=true]")).toHaveCount(0);
    } finally {
      await context.close();
    }
  });

test("page links work as links and the server renders the requested page", async ({
  page,
}) => {
  await page.goto(next + "/forms?page=2");
  const pager = page.getByRole("navigation", { name: "Delivery pages" });
  await expect(pager).toContainText("Page 2 of 6");
  await pager.getByRole("link", { name: "Next page" }).click();
  await expect(page).toHaveURL(/page=3/);
  await expect(
    pager.getByRole("link", { name: "Page 3", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  const tabs = page.getByRole("navigation", { name: "Webhooks" });
  await expect(tabs.locator("[aria-current=page]")).toHaveText("Endpoints");
  await tabs.getByRole("link", { name: "Pages Router" }).click();
  await expect(page).toHaveURL(/forms-classic/);
});

test("native validation, FormData and reset work in the Pages Router", async ({
  page,
}) => {
  await page.goto(next + "/forms-classic", { waitUntil: "networkidle" });
  const name = page.getByRole("textbox", { name: "Name", exact: true });
  await button(page, "Save endpoint").click();
  // The browser stops at the first missing required control.
  await expect(name).toBeFocused();
  await expect(page.locator("output")).toHaveText("");
  await name.fill("Orders");
  await page.getByLabel("Endpoint URL").fill("https://a.example");
  await page.getByRole("radio", { name: "Team" }).press("Space");
  await page.keyboard.press("ArrowDown");
  await page.getByRole("checkbox", { name: "I accept" }).press("Space");
  await name.press("Enter");
  await expect(page.locator("output")).toHaveText(
    "name=Orders&url=https%3A%2F%2Fa.example&region=eu-west&notes=&plan=business&retries=on&terms=on",
  );
  await button(page, "Reset").click();
  await expect(name).toHaveValue("");
  await expect(page.getByRole("radio", { name: "Business" })).not.toBeChecked();
  await expect(page.getByRole("switch")).toBeChecked();
  await button(page, "Pause all").click();
  await button(page.getByRole("dialog"), "Pause endpoints").click();
  await expect(
    page.locator("[aria-live]", { hasText: "Endpoints paused" }),
  ).toBeVisible();
  await expect(button(page, "Pause all")).toBeFocused();
});

test("migrated editors link their errors and keep their names", async ({
  page,
}) => {
  let el = await preview(page, "ResourceWizard");
  await button(el, "Continue").click();
  const name = el.getByRole("textbox", { name: "Name", exact: true });
  await expect(name).toHaveAccessibleDescription("Required");
  await expect(name).toHaveAttribute("aria-invalid", "true");
  el = await preview(page, "ConfigurationEditor");
  await button(el, "JSON").click();
  const source = el.getByRole("textbox", { name: "JSON configuration" });
  await source.fill("{");
  await expect(source).toHaveAccessibleDescription(/line 1, column 2/);
  el = await preview(page, "KeyValueEditor");
  await el.getByLabel("Key 2").fill("REGION");
  await expect(el.getByLabel("Key 1")).toHaveAccessibleDescription(
    "Duplicate key",
  );
});

test("a pending confirmation ignores Escape, holds focus and can be retried", async ({
  page,
}) => {
  const el = await preview(page, "ConfirmDialog");
  const opener = button(el, "Restart worker-2");
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Restart worker-2?" });
  await expect(dialog).toHaveAccessibleDescription(/Three running jobs/);
  await expect(button(dialog, "Cancel")).toBeFocused();
  const confirm = button(dialog, "Restart worker");
  await confirm.click();
  await expect(confirm).toBeDisabled();
  await expect(dialog).toHaveAttribute("aria-busy", "true");
  await expect(dialog).toBeFocused();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("alert")).toHaveText(
    "worker-2 did not respond. Try again.",
  );
  await expect(confirm).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test("credential dialogs name the action and return focus", async ({
  page,
}) => {
  const el = await preview(page, "ApiKeyManager");
  const rotate = button(el, "Rotate Mail worker");
  await rotate.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("Confirm rotate for Mail worker?");
  await page.keyboard.press("Escape");
  await expect(rotate).toBeFocused();
  await rotate.click();
  await button(dialog, "Confirm rotate").click();
  await expect(dialog).toHaveAccessibleName("Credential value");
  await button(dialog, "Dismiss value").click();
  await expect(rotate).toBeFocused();
  await button(el, "Revoke Mail worker").click();
  await button(dialog, "Confirm revoke").click();
  await expect(el.getByRole("status")).toHaveText("Key revoked.");
  await expect(
    el.locator(".nf-overflow", { has: page.getByRole("table") }),
  ).toBeFocused();

  const create = button(el, "Create an API key");
  await create.click();
  await expect(dialog).toHaveAccessibleName("Create an API key");
  const name = dialog.getByRole("textbox", { name: "Key name" });
  await name.press("Enter");
  await expect(name).toBeFocused();
  await expect(name).toHaveAccessibleDescription("Enter a name.");
  await expect(dialog.getByRole("group", { name: "Scopes" })).toHaveAccessibleDescription(
    "Choose at least one scope.",
  );
  await name.fill("Billing");
  await expect(name).toHaveAccessibleDescription("");
  await dialog.getByLabel("Environment").selectOption("sandbox");
  await dialog.getByLabel("Expiry date (UTC)").fill("2099-01-01");
  await dialog.getByLabel("Read delivery events").check();
  await button(dialog, "Create key").click();
  await expect(dialog).toContainText("nf_demo_created_value");
  await page.keyboard.press("Escape");
  await expect(create).toBeFocused();
  await expect(el.getByRole("row", { name: /^Billing/ })).toContainText(
    "Jan 1, 2099, 23:59 UTC",
  );
});

test("tabs move with the keyboard and show one panel", async ({ page }) => {
  const el = await preview(page, "Tabs");
  const tab = (name) => el.getByRole("tab", { name });
  await tab("Overview").focus();
  await page.keyboard.press("ArrowRight");
  await expect(tab("Headers")).toBeFocused();
  await expect(tab("Headers")).toHaveAttribute("aria-selected", "true");
  await expect(el.getByRole("tabpanel", { name: "Headers" })).toBeVisible();
  await page.keyboard.press("End");
  await expect(tab("Attempts")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(tab("Overview")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(el.getByRole("tabpanel")).toBeFocused();
});

test("callback pagination moves the current page and announces it", async ({
  page,
}) => {
  const el = await preview(page, "Pagination");
  const pager = el.getByRole("navigation", { name: "Delivery pages" });
  await button(pager, "Next page").click();
  await expect(pager.locator("[aria-live=polite]")).toHaveText("Page 5 of 12");
  await expect(button(pager, "Page 5")).toHaveAttribute("aria-current", "page");
  await button(pager, "Page 12").click();
  await expect(button(pager, "Next page")).toBeDisabled();
});

test("a toast waits while focused, then dismisses and restores focus", async ({
  page,
}) => {
  await page.clock.install();
  const el = await preview(page, "Toast");
  const status = el.locator(".nf-toast [aria-live]");
  const pause = button(el, "Pause endpoint");
  await pause.click();
  await expect(status).toHaveText("Endpoint paused");
  await page.keyboard.press("Tab");
  await expect(button(el, "Undo")).toBeFocused();
  await page.clock.runFor(20000);
  await expect(status).toHaveText("Endpoint paused");
  await button(el, "Dismiss notification").press("Enter");
  await expect(status).toHaveText("");
  await expect(pause).toBeFocused();
  await pause.press("Enter");
  await expect(status).toHaveText("Endpoint paused");
  await page.clock.runFor(6100);
  await expect(status).toHaveText("");
});

for (const theme of ["light", "dark"])
  test(
    "field messages, switches and selected tabs keep their contrast in " +
      theme,
    async ({ page }) => {
      await preview(page, "Switch");
      await installContrast(page);
      await setTheme(page, theme);
      const ratios = await page.evaluate(() => {
        const visible = (selector) =>
          [...document.querySelectorAll(selector)].filter((el) =>
            el.checkVisibility(),
          );
        const against = (el, color) => window.contrast(color, el.parentElement);
        return {
          text: visible(
            "#Field :is(.nf-field-hint, .nf-field-error, .nf-field-optional, .nf-field-label), .nf-tab",
          ).map((el) => [
            el.textContent,
            window.contrast(getComputedStyle(el).color, el),
          ]),
          marks: [
            ...visible(".nf-switch:enabled").map((el) => [
              "switch " + el.checked,
              against(el, getComputedStyle(el).borderTopColor),
            ]),
            ...visible(".nf-switch:enabled").map((el) => [
              "thumb " + el.checked,
              window.contrast(
                getComputedStyle(el, "::before").backgroundColor,
                el,
              ),
            ]),
            ...visible(".nf-tab:is([aria-selected=true], [aria-current])").map(
              (el) => [
                "tab",
                window.contrast(getComputedStyle(el).borderBottomColor, el),
              ],
            ),
            ...visible(".nf-input[aria-invalid=true]").map((el) => [
              "invalid",
              window.contrast(getComputedStyle(el).borderTopColor, el),
            ]),
          ],
        };
      });
      expect(ratios.text.length).toBeGreaterThan(8);
      expect(ratios.marks.length).toBeGreaterThan(5);
      expect(ratios.text.filter(([, ratio]) => ratio < 4.5)).toEqual([]);
      expect(ratios.marks.filter(([, ratio]) => ratio < 3)).toEqual([]);
    },
  );

for (const route of ["/forms", "/forms-classic"])
  test(
    "controls follow density and fit a phone on " + route,
    async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 800 });
      await page.goto(next + route);
      const height = route === "/forms" ? 32 : 28;
      const controls = [
        page.getByRole("textbox", { name: "Name", exact: true }),
        page.getByLabel("Region"),
      ];
      for (const control of controls)
        expect((await control.boundingBox()).height).toBe(height);
      // A system font with taller lines, such as Noto Sans, changes nothing.
      await page.addStyleTag({
        content: `
          @font-face { font-family: Tall; src: url(${tallFont}); ascent-override: 107%; descent-override: 30%; line-gap-override: 0%; }
          .nf-root { --nf-brand-font-ui: Tall; }`,
      });
      expect(
        await page.evaluate(
          async () => (await document.fonts.load("14px Tall")).length,
        ),
      ).toBe(1);
      for (const control of controls)
        expect((await control.boundingBox()).height).toBe(height);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(375);
    },
  );

test("the form example sends the focus to the first error, then saves", async ({
  page,
}) => {
  const el = await preview(page, "Field");
  const url = el.getByRole("textbox", { name: "Endpoint URL" });
  const save = button(el, "Save endpoint");
  await save.press("Enter");
  await expect(url).toBeFocused();
  await url.fill("https://hooks.example.com");
  await save.press("Enter");
  await expect(el.getByRole("radio", { name: "All events" })).toBeFocused();
  await expect(
    el.getByRole("radiogroup", { name: "Events" }),
  ).toHaveAccessibleDescription("Choose which events to send");
  await page.keyboard.press("Space");
  await el.getByRole("checkbox").check();
  await save.press("Enter");
  await expect(el.locator(".nf-toast")).toContainText("Order events saved");
});
