import { test, expect } from "@playwright/test";

const names = [
  "cloud-console-dashboard",
  "collection-explorer",
  "message-inspector",
  "observability-workspace",
  "deployment-console",
  "topology-explorer",
  "provisioning-wizard",
  "identity-access-console",
  "billing-usage-portal",
];
/** The production build, which npm run docs puts in the docs site. */
const vite = (name) => "/docs/templates/" + name + "/";
/** The same source in both Next.js routers. */
const nextRouters = ["templates", "templates-classic"].map(
  (folder) => (name) => `http://127.0.0.1:3217/${folder}/${name}`,
);
/** The first record, in a table or in a tree. */
const record = (page) => page.locator("tbody tr, [role=treeitem]").first();
/** The parts that fail on their own with the error fixture, when not one. */
const failures = {
  "cloud-console-dashboard": 4,
  "observability-workspace": 3,
  "topology-explorer": 2,
};
const table = (page, name) => page.getByRole("table", { name, exact: true });
const rows = (page, name) => table(page, name).locator("tbody tr");

let problems;
test.beforeEach(({ page }) => {
  problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  // Hydration mismatches are console errors.
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
});
test.afterEach(() => expect(problems).toEqual([]));

for (const name of names) {
  test(`${name} fits a phone in both themes and densities`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(vite(name));
    await expect(record(page)).toBeVisible();
    const theme = page.locator('[data-nf-part="theme"]');
    for (const value of ["light", "dark"])
      for (const density of ["comfortable", "compact"]) {
        await page.getByLabel("Theme").selectOption(value);
        await page.getByLabel("Density").selectOption(density);
        await expect(theme).toHaveAttribute("data-theme", value);
        await expect(theme).toHaveAttribute("data-density", density);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(375);
      }
  });

  test(`${name} keeps the focus when a retry fails or works`, async ({
    page,
  }) => {
    // The sample service fails until the page allows it.
    await page.goto(vite(name) + "?source=error");
    const retry = page.getByRole("button", { name: "Retry" }).last();
    // The panels of a screen fail one after the other.
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(
      failures[name] ?? 1,
    );
    await retry.press("Enter");
    await expect(retry).toHaveAttribute("aria-busy", "true");
    await expect(retry).not.toHaveAttribute("aria-busy");
    await expect(retry).toBeFocused();
    await page.getByRole("link", { name: "Synthetic data" }).click();
    await expect(record(page)).toBeVisible();
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  });

  for (const next of nextRouters)
    test(`${name} hydrates at ${new URL(next(name)).pathname}`, async ({
      page,
      request,
    }) => {
      expect(await (await request.get(next(name))).text()).toContain(
        "Acme console",
      );
      await page.goto(next(name));
      await expect(record(page)).toBeVisible();
      await page.getByRole("link", { name: "Empty fixture" }).click();
      await expect(page).toHaveURL(next(name) + "?source=empty");
      await expect(page.getByText(/yet$/).first()).toBeVisible();
      await page.goBack();
      await expect(page).toHaveURL(next(name));
      await expect(record(page)).toBeVisible();
      await page.goForward();
      await expect(page.getByText(/yet$/).first()).toBeVisible();
      await page.reload();
      await expect(page.getByText(/yet$/).first()).toBeVisible();
    });
}

test("the dashboard follows the scope and keeps it in links", async ({
  page,
}) => {
  const url = vite("cloud-console-dashboard");
  await page.goto(url);
  await expect(
    page.getByText("Storefront · Production · us-east-1"),
  ).toBeVisible();
  const banner = page.getByRole("group", { name: /Higher error rates/ });
  await expect(banner).toBeVisible();
  await expect(page.getByRole("meter")).toHaveCount(3);
  await page.getByLabel("Period").selectOption("7d");
  await expect(page).toHaveURL(/period=7d/);

  await page.getByLabel("Region").focus();
  await page.getByLabel("Region").selectOption("eu-central-1");
  await expect(page.getByLabel("Region")).toBeFocused();
  await expect(
    page.getByRole("group", { name: "Database maintenance" }),
  ).toBeVisible();
  await expect(banner).toHaveCount(0);

  // The link goes away with the page, so the focus moves to the new content.
  await page.getByRole("link", { name: "View all activity" }).press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Activity");
  await expect(page.getByRole("main")).toBeFocused();
  await expect(page).toHaveTitle("Activity · Acme console");
  await expect(page).toHaveURL(/region=eu-central-1/);
  await page
    .getByRole("navigation", { name: "Activity pages" })
    .getByRole("link", { name: "Next page" })
    .click();
  await expect(page.getByText("11–20 of 46")).toBeVisible();
  await page.getByLabel("Type").selectOption("access");
  await expect(page).not.toHaveURL(/page=/);
  await expect(
    page.getByRole("cell", { name: "Deployed a revision" }),
  ).toHaveCount(0);
  await page.goBack();
  await expect(page.getByLabel("Type")).toHaveValue("");
});

test("a dismissed banner stays away from the next page", async ({ page }) => {
  await page.goto(vite("cloud-console-dashboard"));
  const banner = page.getByRole("group", { name: /Higher error rates/ });
  await banner.getByRole("button", { name: /Dismiss/ }).press("Enter");
  await expect(banner).toHaveCount(0);
  await page.getByRole("link", { name: "Usage and quotas" }).click();
  await expect(page.getByRole("meter")).toHaveCount(6);
  await page.getByLabel("Environment").selectOption("Staging");
  await expect(page.getByRole("meter")).toHaveCount(6);
  await expect(banner).toHaveCount(0);
});

test("every panel of the dashboard fails and is empty on its own", async ({
  page,
}) => {
  const url = vite("cloud-console-dashboard");
  await page.goto(url + "?source=error");
  for (const service of ["status", "metrics", "quota", "activity"])
    await expect(
      page.getByText(`The ${service} service could not be reached.`),
    ).toBeVisible();
  await page.goto(url + "?source=empty");
  for (const title of ["No traffic yet", "No quotas yet", "No activity yet"])
    await expect(page.getByText(title)).toBeVisible();
  await page.goto(url + "?source=empty&view=activity&kind=access");
  await expect(page.getByText("No activity matches this filter")).toBeVisible();
  await expect(page.getByText("No activity yet")).toHaveCount(0);
  await page.getByRole("link", { name: "Clear filter" }).click();
  await expect(page.getByText("No activity yet")).toBeVisible();
});

test("the dashboard menu works with the keyboard on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(vite("cloud-console-dashboard"));
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  await menu.press("Enter");
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(menu).toBeFocused();
  await page.keyboard.press("Enter");
  await page
    .getByRole("link", { name: "Activity", exact: true })
    .press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Activity");
  await expect(menu).toHaveAttribute("aria-expanded", "false");
});

test("the explorer filters by text and fields, and says what is wrong", async ({
  page,
}) => {
  await page.goto(vite("collection-explorer"));
  await expect(rows(page, "Email logs")).toHaveCount(10);
  const filter = page.getByLabel("Filter", { exact: true });
  await filter.fill("status:bounced");
  await filter.press("Enter");
  await expect(page).toHaveURL(/q=status%3Abounced/);
  await expect(page.getByRole("cell", { name: "Delivered" })).toHaveCount(0);

  await filter.fill("color:red");
  await filter.press("Enter");
  await expect(filter).toHaveAccessibleDescription(/color/);
  await expect(page).toHaveURL(/q=status%3Abounced/);

  await filter.fill("nothing-like-this");
  await filter.press("Enter");
  await expect(page.getByText("Nothing matches this filter")).toBeVisible();
  await expect(page.getByText("Nothing here yet")).toHaveCount(0);
  await page.getByRole("link", { name: "Clear filter" }).first().click();
  await expect(filter).toHaveValue("");
  await expect(rows(page, "Email logs")).toHaveCount(10);

  // A broken filter in a link explains itself and can be cleared.
  await page.goto(vite("collection-explorer") + "?q=status:(");
  await expect(page.getByText("This filter cannot be read")).toBeVisible();
  await expect(filter).toHaveAttribute("aria-invalid", "true");
});

test("saved views and columns change the table", async ({ page }) => {
  await page.goto(vite("collection-explorer"));
  await page.getByRole("button", { name: "Saved views" }).press("Enter");
  const dialog = page.getByRole("dialog", { name: "Saved views" });
  await dialog.getByLabel("Saved views").selectOption("Bounced messages");
  await dialog.getByRole("button", { name: "Apply view" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Saved views" })).toBeFocused();
  await expect(
    page.getByText("Applied the view Bounced messages."),
  ).toBeVisible();
  await expect(page.getByRole("cell", { name: "Delivered" })).toHaveCount(0);

  await page.getByRole("button", { name: "Columns" }).click();
  await page.getByLabel("Attempts").uncheck();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(
    page.getByRole("columnheader", { name: "Attempts" }),
  ).toHaveCount(0);

  await page.getByRole("button", { name: "Saved views" }).click();
  await dialog.getByLabel("View name").fill("Bounces, short");
  await dialog.getByRole("button", { name: "Save view" }).click();
  await page.keyboard.press("Escape");
  await page.goto(vite("collection-explorer"));
  await page.getByRole("button", { name: "Saved views" }).click();
  await dialog.getByLabel("Saved views").selectOption("Bounces, short");
  await dialog.getByRole("button", { name: "Apply view" }).click();
  await expect(page).toHaveURL(/columns=/);
  await expect(
    page.getByRole("columnheader", { name: "Attempts" }),
  ).toHaveCount(0);
});

test("the selection spans pages and every match", async ({ page }) => {
  await page.goto(vite("collection-explorer") + "?q=status:bounced");
  await page.getByLabel("Select visible rows").check();
  await page.getByRole("link", { name: "Next page" }).click();
  await expect(page.getByText("11–13 of 13")).toBeVisible();
  await page.locator("tbody").getByRole("checkbox").first().check();
  const scope = page.getByRole("main").getByRole("combobox").first();
  await expect(scope).toContainText("11 selected");
  await scope.selectOption("all");
  await page.getByRole("button", { name: "Retry delivery" }).click();
  await page.getByRole("button", { name: /Confirm/ }).click();
  await expect(page.getByText(/succeeded · 0 failed/)).toBeVisible();
  // Every match was retried, so none of them is bounced any more.
  await expect(page.getByText("Nothing matches this filter")).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("group", { name: "Results" })).toBeFocused();
});

test("a record opens from the table and from a link", async ({ page }) => {
  await page.goto(vite("collection-explorer"));
  const preview = page.getByRole("button", { name: "Preview msg_90146" });
  await preview.press("Enter");
  await expect(page).toHaveURL(/record=msg_90146/);
  const detail = page.getByRole("group", { name: "Details of msg_90146" });
  await expect(detail.getByRole("heading")).toBeVisible();
  await detail.getByRole("button", { name: "Copy path" }).focus();
  await page.keyboard.press("Escape");
  await expect(detail).toHaveCount(0);
  await expect(preview).toBeFocused();
  // On another page of the table than the first.
  await page.goto(vite("collection-explorer") + "?record=msg_90010");
  await expect(
    page.getByRole("group", { name: "Details of msg_90010" }),
  ).toContainText("msg_90010");
  await page.goto(vite("collection-explorer") + "?record=msg_1");
  await expect(page.getByText("Record not found")).toBeVisible();
});

test("messages are found, and links open one event", async ({ page }) => {
  await page.goto(vite("message-inspector"));
  const field = page.getByLabel("Message ID, recipient or subject");
  await field.fill("nobody");
  await field.press("Enter");
  await expect(page.getByText("No messages match this search")).toBeVisible();
  await page.getByRole("link", { name: "Clear search" }).click();
  await expect(rows(page, "Messages")).toHaveCount(10);
  await rows(page, "Messages").nth(1).getByRole("link").press("Enter");
  await expect(page).toHaveURL(/message=msg_7035/);
  await expect(page.getByRole("main")).toBeFocused();
  await expect(page).toHaveTitle("msg_7035 · Acme console");

  await page.getByRole("button", { name: /^Accepted/ }).press("Enter");
  await expect(page).toHaveURL(/tab=Payload&event=accepted/);
  await page.reload();
  await expect(page.getByRole("button", { name: /^Accepted/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByLabel("Search JSON").fill("transactional");
  await expect(page.locator("output")).toContainText("1");
  await page.getByRole("button", { name: "Headers", exact: true }).click();
  await expect(page).toHaveURL(/tab=Headers/);
  await expect(page.getByText("Authentication-Results")).toBeVisible();
  await page.goto(
    vite("message-inspector") + "?message=msg_7035&event=webhook:wh_req_7035_2",
  );
  await expect(
    page.getByRole("button", { name: /^Webhook #2/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.goto(vite("message-inspector") + "?message=msg_1");
  await expect(page.getByText("Message not found")).toBeVisible();
});

test("a webhook is replayed, and a failed replay says so", async ({ page }) => {
  await page.goto(vite("message-inspector") + "?message=msg_7035&tab=Webhooks");
  await page.getByRole("button", { name: "Replay webhook" }).click();
  await page.getByRole("button", { name: "Confirm replay" }).click();
  await expect(page.getByText("Webhook attempts (3)")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Webhook #3/ })).toBeVisible();
  // The endpoint of this message is off.
  await page.goto(vite("message-inspector") + "?message=msg_7034&tab=Webhooks");
  await page.getByRole("button", { name: "Replay webhook" }).click();
  await page.getByRole("button", { name: "Confirm replay" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Replay was not confirmed",
  );
  await expect(page.getByText("Webhook attempts (1)")).toBeVisible();
});

test("a change of the suppression is saved with its reason", async ({
  page,
}) => {
  await page.goto(vite("message-inspector") + "?message=msg_7036");
  const history = page.getByRole("region", { name: "Suppression history" });
  await page.getByRole("button", { name: "Manage suppression" }).click();
  await expect(history).toBeFocused();
  await expect(rows(page, "Suppression history")).toHaveCount(3);
  const change = history.getByRole("button", { name: "Change suppression" });
  await change.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Allow this address" });
  const reason = dialog.getByLabel("Reason");
  await reason.press("Enter");
  await expect(reason).toHaveAccessibleDescription(/Enter a reason\./);
  await reason.fill("The mailbox exists again");
  await reason.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(change).toBeFocused();
  await expect(rows(page, "Suppression history")).toHaveCount(4);
  await expect(rows(page, "Suppression history").first()).toContainText(
    "The mailbox exists again",
  );
  await expect(page.getByText("Recipient · Active")).toBeVisible();
});
