import { expect, test } from "@playwright/test";

const site = "https://ui.noxfabric.com/";
const dark = "rgb(0, 0, 0)";
const light = "rgb(250, 250, 250)";

test("every page in the sitemap has its own title, description and address", async ({ request }) => {
  const robots = await (await request.get("/docs/robots.txt")).text();
  expect(robots).toContain(`Sitemap: ${site}sitemap.xml`);
  const sitemap = await (await request.get("/docs/sitemap.xml")).text();
  const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url);
  expect(urls).toEqual(
    expect.arrayContaining(["", "reference.html", "console/", "starter/", "templates/message-inspector/"].map((path) => site + path)),
  );
  const seen = { title: new Set(), description: new Set() };
  for (const url of urls) {
    const page = "/docs/" + url.slice(site.length);
    const response = await request.get(page);
    expect(response.ok(), url).toBe(true);
    const html = await response.text();
    const find = (pattern) => html.match(pattern)?.[1];
    expect(find(/<link\s+rel="canonical"\s+href="(.*?)"/), url).toBe(url);
    expect(find(/<meta\s+property="og:url"\s+content="(.*?)"/), url).toBe(url);
    expect(find(/<meta\s+property="og:title"\s+content="(.*?)"/), url).toBeTruthy();
    expect(find(/<meta\s+property="og:description"\s+content="(.*?)"/), url).toBeTruthy();
    seen.title.add(find(/<title>(.*?)<\/title>/));
    seen.description.add(find(/<meta\s+name="description"\s+content="(.*?)"/));
    const image = find(/<meta\s+property="og:image"\s+content="(.*?)"/);
    for (const file of [
      "/docs/" + image.slice(site.length),
      ...[...html.matchAll(/<link rel="(?:icon|apple-touch-icon|preload)" href="(.*?)"/g)].map(
        ([, href]) => new URL(href, "http://127.0.0.1" + page).pathname,
      ),
    ])
      expect((await request.get(file)).ok(), url + " " + file).toBe(true);
  }
  for (const values of Object.values(seen)) {
    expect(values.size).toBe(urls.length);
    expect(values).not.toContain(undefined);
  }
});

test("the landing page has one main heading and valid structured data", async ({ page }) => {
  await page.goto("/docs/");
  await expect(page.locator("h1")).toHaveCount(1);
  const data = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  expect(data["@graph"].map((item) => item["@type"])).toEqual(["WebSite", "SoftwareSourceCode", "Organization"]);
});

test("the chosen theme stays after a reload and applies to both pages", async ({ page }) => {
  const landing = page.locator(".landing"),
    reference = page.locator(".site");
  await page.goto("/docs/");
  await expect(landing).toHaveCSS("background-color", light);
  await page.getByRole("button", { name: "Use dark theme" }).click();
  await expect(landing).toHaveCSS("background-color", dark);
  await page.reload();
  await expect(landing).toHaveCSS("background-color", dark);
  await expect(page.getByRole("button", { name: "Use light theme" })).toBeVisible();
  await page.goto("/docs/reference.html");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(reference).toHaveCSS("color-scheme", "dark");
  // The reference can go back to the system setting, which is light here.
  const toggle = page.getByRole("button", { name: "Toggle theme" });
  await expect(toggle).toHaveAttribute("title", "Use system theme");
  await toggle.click();
  await expect(reference).toHaveCSS("color-scheme", "light");
  await page.goto("/docs/");
  await expect(landing).toHaveCSS("background-color", light);
});

test("without a choice, both pages follow the system setting", async ({ page }) => {
  for (const [path, root] of [["/docs/", ".landing"], ["/docs/reference.html", ".site"]]) {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto(path);
    await expect(page.locator(root)).toHaveCSS("color-scheme", "dark");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator(root)).toHaveCSS("color-scheme", "light");
  }
});

for (const [choice, colorScheme] of [["dark", "light"], ["light", "dark"], [null, "dark"]])
  test(`the first paint has the right theme, chosen ${choice}, system ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.addInitScript((theme) => theme && localStorage.setItem("nf-ui-theme", theme), choice);
    // Without the scripts of the page, only the inline one in the head runs.
    await page.route("**/assets/*.js", (route) => route.abort());
    const isDark = (choice ?? colorScheme) === "dark";
    for (const [path, root] of [["/docs/", ".landing"], ["/docs/reference.html", ".site"]]) {
      await page.goto(path);
      await expect(page.locator(root)).toHaveCSS("color-scheme", isDark ? "dark" : "light");
    }
    await page.goto("/docs/");
    await expect(page.locator("#install")).toHaveCSS("color-scheme", isDark ? "light" : "dark");
  });

test("the theme still changes when the browser blocks storage", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", { get: () => { throw new DOMException("Blocked", "SecurityError"); } }),
  );
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/docs/");
  await page.getByRole("button", { name: "Use dark theme" }).click();
  await expect(page.locator(".landing")).toHaveCSS("background-color", dark);
  expect(errors).toEqual([]);
});
