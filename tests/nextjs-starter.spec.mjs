import { test, expect } from "@playwright/test";

// The production build of templates/nextjs-app-router-starter.
const url = "http://127.0.0.1:3218";
const createButton = (page) =>
  page.getByRole("button", { name: "Create resource", exact: true }).first();
const table = (page) => page.getByRole("table", { name: "Resources" });
const pager = (page) =>
  page.getByRole("navigation", { name: "Resources pages" });

let problems;
test.beforeEach(({ page }) => {
  problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  // Hydration mismatches and blocked scripts or styles are console errors.
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
});
test.afterEach(() => expect(problems).toEqual([]));

test("the server renders the rows and every script carries the nonce", async ({
  request,
}) => {
  const response = await request.get(url + "/?region=eu-central-1");
  const policy = response.headers()["content-security-policy"];
  const nonce = policy.match(/'nonce-([^']+)'/)[1];
  expect(policy).not.toContain("unsafe-eval");
  const html = await response.text();
  expect(html).toContain('href="/resources/');
  expect(html).toContain("eu-central-1");
  const scripts = html.match(/<script\b[^>]*>/g);
  expect(scripts.length).toBeGreaterThan(0);
  for (const script of scripts) expect(script).toContain(`nonce="${nonce}"`);
  const again = await request.get(url + "/");
  expect(again.headers()["content-security-policy"]).not.toContain(nonce);
});

test("a saved theme and density are in the first response", async ({
  page,
}) => {
  await page.goto(url, { waitUntil: "networkidle" });
  const theme = page.locator('[data-nf-part="theme"]');
  await expect(theme).toHaveAttribute("data-theme", "system");
  await page.getByLabel("Theme").selectOption("dark");
  await page.getByLabel("Density").selectOption("compact");
  await expect(theme).toHaveAttribute("data-theme", "dark");
  await expect(theme).toHaveAttribute("data-density", "compact");
  const html = await (await page.request.get(url)).text();
  expect(html).toContain('data-theme="dark" data-density="compact"');
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByLabel("Theme")).toHaveValue("dark");
  await expect(page.getByLabel("Density")).toHaveValue("compact");
});

test("filters live in the URL, and Clear filters and Back restore the form", async ({
  page,
}) => {
  await page.goto(url, { waitUntil: "networkidle" });
  const search = page.getByLabel("Search");
  await search.fill("nothing-like-this");
  await search.press("Enter");
  await expect(page).toHaveURL(url + "/?search=nothing-like-this");
  await expect(
    page.getByText("No resources match these filters"),
  ).toBeVisible();
  await expect(page.getByText("No resources yet")).toHaveCount(0);

  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(url + "/");
  await expect(search).toHaveValue("");
  await expect(table(page).locator("tbody tr")).toHaveCount(10);

  await page.getByLabel("Region").selectOption("us-west-2");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(url + "/?region=us-west-2");
  await expect(
    table(page).getByRole("cell", { name: "us-east-1" }),
  ).toHaveCount(0);
  await page.goBack();
  await expect(page.getByLabel("Region")).toHaveValue("");
});

test("pages and records are links that keep keyboard focus", async ({
  page,
}) => {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => (window.sameDocument = true));
  const next = pager(page).getByRole("link", { name: "Next page" });
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(url + "/?page=2");
  await expect(pager(page)).toContainText("11–20 of");
  await expect(next).toBeFocused();

  const record = table(page).locator("tbody a").first();
  const name = await record.innerText();
  const updated = await table(page).locator("tbody td").nth(6).innerText();
  await record.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page).toHaveTitle(name + " · Acme console");
  await expect(page.locator("time").last()).toHaveText(updated);
  await page
    .getByRole("navigation", { name: "Breadcrumbs" })
    .getByRole("link", { name: "Resources" })
    .click();
  await expect(page).toHaveURL(url + "/");
  expect(await page.evaluate(() => window.sameDocument)).toBe(true);

  // A page past the end shows the last one.
  await page.goto(url + "/?page=999", { waitUntil: "networkidle" });
  await expect(pager(page).getByRole("link", { name: "Next page" })).toBeDisabled();
  await expect(table(page).locator("tbody tr").first()).toBeVisible();
});

test("a resource is created with the keyboard", async ({ page }) => {
  await page.goto(url + "/?source=empty", { waitUntil: "networkidle" });
  await expect(page.getByText("No resources yet")).toBeVisible();
  await expect(page.getByRole("link", { name: "Clear filters" })).toHaveCount(0);
  const create = createButton(page);
  const dialog = page.getByRole("dialog", { name: "Create resource" });
  await create.focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(create).toBeFocused();

  await page.keyboard.press("Enter");
  const name = dialog.getByLabel("Name");
  await name.press("Enter");
  await expect(name).toHaveAccessibleDescription(
    "Enter a name for the resource.",
  );
  const value = "keyboard-vm-" + Date.now();
  await name.fill(value);
  await name.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(create).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: value })).toHaveText(
    `Created ${value} in us-east-1.`,
  );
  await expect(page).toHaveURL(url + "/");
  await expect(table(page).locator("tbody tr").first()).toContainText(value);
});

test("a failing service keeps the page and the input", async ({ page }) => {
  await page.goto(url + "/?source=error", { waitUntil: "networkidle" });
  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toContainText("Could not load resources");
  await expect(alert).toContainText("The resource service could not be reached.");
  const retry = page.getByRole("button", { name: "Retry" });
  await retry.press("Enter");
  await expect(retry).toBeDisabled();
  await expect(retry).toBeEnabled();
  await expect(alert).toBeVisible();

  await createButton(page).click();
  const dialog = page.getByRole("dialog", { name: "Create resource" });
  await dialog.getByLabel("Name").fill("kept-name");
  await dialog.getByLabel("Name").press("Enter");
  await expect(dialog.getByRole("alert")).toHaveText(
    "The resource service could not be reached.",
  );
  await expect(dialog.getByLabel("Name")).toHaveValue("kept-name");
  await page.keyboard.press("Escape");

  await page
    .getByRole("navigation", { name: "Sample data" })
    .getByRole("link", { name: "Synthetic data" })
    .click();
  await expect(table(page).locator("tbody tr")).toHaveCount(10);
});

test("unknown records show a not found page", async ({ page }) => {
  const response = await page.goto(url + "/resources/vm-0");
  expect(response.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Page not found",
  );
  // The browser logs the 404 of the page itself.
  problems = problems.filter((text) => !text.includes("404"));
});

test("the page fits a phone in both themes and densities", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(url, { waitUntil: "networkidle" });
  for (const theme of ["light", "dark"])
    for (const density of ["comfortable", "compact"]) {
      await page.getByLabel("Theme").selectOption(theme);
      await page.getByLabel("Density").selectOption(density);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(375);
    }
});
