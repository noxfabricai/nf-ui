import { createRequire } from "node:module";
import { expect, test } from "@playwright/test";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const chapters = ["Inspect", "Trace", "Review a fix"];
/** What each chapter shows after its last step. */
const results = ['"upstream_timeout"', "slowestReplyMs", "Simulated. Nothing was deployed."];

async function open(page, path = "/docs/") {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(path);
  const player = page.locator("#walkthrough");
  return {
    errors,
    frame: page.locator(".frame"),
    chapter: (name) => player.getByRole("button", { name, exact: true }),
    button: (name) => player.getByRole("button", { name, exact: true }),
    show: () => player.evaluate((node) => node.scrollIntoView()),
  };
}
const calm = { reducedMotion: "reduce" };

test("the root is a landing page that reads without scripts", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:4217/docs/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Build the control plane.");
  await expect(page.getByText(/version \d+\.\d+\.\d+/)).toBeVisible();
  for (const name of chapters)
    await expect(page.locator(".chapter-notes").getByRole("heading", { name })).toBeVisible();
  await expect(page.locator(".frame").getByText("Webhook failed")).toBeVisible();
  await context.close();
});

test("navigation and calls to action lead to pages that exist", async ({ page, request }) => {
  await open(page);
  const reference = await (await request.get("/docs/reference.html")).text();
  const links = await page
    .locator("a[href]")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href")));
  for (const href of new Set(links.filter((href) => href.startsWith("./")))) {
    const [path, id] = href.split("#");
    expect((await request.get(new URL(path, page.url()).href)).ok(), href).toBe(true);
    if (id) expect(reference, href).toContain(`id="${id}"`);
  }
  await page.getByRole("link", { name: "Get started" }).click();
  await expect(page).toHaveURL(/reference\.html#Installation$/);
  await expect(page.locator("#Installation")).toBeInViewport();
  await page.getByRole("link", { name: "NF-UI home" }).click();
  await expect(page).toHaveURL(/\/docs\/$/);
});

test("old links to the reference still work", async ({ page }) => {
  for (const path of [
    "#Overview",
    "#MessageInspector",
    "#Installation",
    "#Log-playground",
    "#shadcn-registry",
    "?service=delivery#TraceWaterfall",
    "?deliveryEvent=evt-1",
    "?utm_source=mail#DataTable",
  ]) {
    await page.goto("about:blank");
    await page.goto("/docs/" + path);
    await expect(page).toHaveURL("/docs/reference.html" + path);
  }
  await expect(page.locator("#DataTable")).toBeInViewport();
});

test("landing anchors and campaign links stay on the landing page", async ({ page }) => {
  for (const path of ["#walkthrough", "#components", "#install", "?utm_source=mail", "?from=mail"]) {
    await page.goto("about:blank");
    await page.goto("/docs/" + path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Build the control plane.");
    await expect(page).toHaveURL("/docs/" + path);
  }
});

test("the other published files stay where they were", async ({ request }) => {
  for (const path of [
    "console/",
    "starter/",
    "templates/message-inspector/",
    "r/registry.json",
    "components.json",
    "tokens.json",
    "llms.txt",
    "llms-full.txt",
  ])
    expect((await request.get("/docs/" + path)).ok(), path).toBe(true);
  const catalog = await (await request.get("/docs/components.json")).json();
  expect(catalog.components[0].url).toMatch(/^https:\/\/ui\.noxfabric\.com\/reference\.html#/);
});

test("the walkthrough plays, pauses, resumes and replays", async ({ page }) => {
  const { errors, frame, chapter, button, show } = await open(page);
  await show();
  await expect(frame).toHaveAttribute("data-mode", "play");
  await expect(frame.locator(".pointer")).toHaveCount(1);
  await expect(frame.getByText("Event timeline")).toBeVisible({ timeout: 8000 });
  await button("Pause").click();
  const paused = await frame.innerHTML();
  // Longer than one step, so a timer that kept running would show.
  await page.waitForTimeout(3000);
  expect(await frame.innerHTML()).toBe(paused);
  await button("Play").click();
  await expect(frame.getByText("type:")).toBeVisible({ timeout: 8000 });
  await button("Replay").click();
  await expect(frame.getByText("Last hour, production")).toBeVisible();
  await expect(frame.getByText("Event timeline")).toBeVisible({ timeout: 8000 });
  await chapter("Trace").click();
  await expect(chapter("Trace")).toHaveAttribute("aria-pressed", "true");
  await expect(frame.getByText("trace_7C2").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("the walkthrough stops off screen and never moves the page or the focus", async ({ page }) => {
  const { frame, chapter, show } = await open(page);
  await show();
  await chapter("Review a fix").click();
  const before = await page.evaluate(() => scrollY);
  await expect(frame.getByText("I reviewed this plan")).toBeVisible({ timeout: 10000 });
  expect(await page.evaluate(() => scrollY)).toBe(before);
  await expect(chapter("Review a fix")).toBeFocused();
  await page.locator("#stack").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const hidden = await frame.innerHTML();
  await page.waitForTimeout(3000);
  expect(await frame.innerHTML()).toBe(hidden);
  await expect(page).toHaveURL(/\/docs\/$/);
});

for (const [name, size] of [
  ["desktop", { width: 1380, height: 900 }],
  ["phone", { width: 375, height: 812 }],
])
  test(`with reduced motion, every chapter shows its result, ${name}`, async ({ browser }) => {
    const context = await browser.newContext({ ...calm, viewport: size, baseURL: "http://127.0.0.1:4217" });
    const page = await context.newPage();
    const { errors, frame, chapter, button, show } = await open(page);
    await show();
    for (const [i, title] of chapters.entries()) {
      if (i) await chapter(title).click();
      await expect(frame).toHaveAttribute("data-mode", "pause", { timeout: 8000 });
      await expect(frame.getByText(results[i])).toBeInViewport();
      await expect(frame.locator(".pointer")).toHaveCount(0);
    }
    await expect(frame).not.toContainText("sample-a");
    const animations = await page.evaluate(() => document.getAnimations().length);
    expect(animations).toBe(0);
    // Playing is still possible when the visitor asks for it.
    await button("Replay").click();
    await expect(frame).toHaveAttribute("data-mode", "play");
    expect(errors).toEqual([]);
    await context.close();
  });

test("changing the theme early keeps the sections that load later", async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: "dark", viewport: { width: 1380, height: 500 } });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:4217/docs/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Use light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("#walkthrough .frame")).toHaveCount(1);
  await expect(page.locator("#components .group")).toHaveCount(6);
  await context.close();
});

for (const width of [320, 375, 768, 1024, 1380, 1920])
  test(`nothing scrolls sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const { show } = await open(page);
    await show();
    await page.locator("#components").scrollIntoViewIfNeeded();
    // The page clips its sides, so also check what sticks out of the window.
    expect(
      await page.evaluate(() => [
        document.documentElement.scrollWidth - innerWidth,
        ...[...document.querySelectorAll("h1, h2, h3, p, .nf-button, .example, .frame, .layer-label")]
          .filter((node) => !node.closest(".example, .scene") || node.matches(".example"))
          .filter((node) => node.getClientRects().length && node.getBoundingClientRect().right > innerWidth + 1)
          .map((node) => node.outerHTML.slice(0, 80)),
      ]),
    ).toEqual([0]);
  });

test("the phone menu opens, closes with Escape and leads to the reference", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page);
  const menu = page.locator("summary[aria-label=Menu]");
  await menu.focus();
  await page.keyboard.press("Enter");
  const link = page.getByRole("navigation", { name: "Menu" }).getByRole("link", { name: "Playgrounds" });
  await expect(link).toBeVisible();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await expect(link).toBeHidden();
  await expect(menu).toBeFocused();
  await page.keyboard.press("Enter");
  await link.click();
  await expect(page).toHaveURL(/reference\.html#Log-playground$/);
});

test("Tab skips the demonstration and always shows the focus", async ({ page }) => {
  await page.emulateMedia(calm);
  const { show } = await open(page);
  await show();
  await expect(page.locator(".frame")).toHaveAttribute("data-mode", "pause", { timeout: 8000 });
  await page.evaluate(() => scrollTo(0, 0));
  const seen = [];
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press("Tab");
    seen.push(
      await page.evaluate(() => {
        const node = document.activeElement;
        return {
          text: node.getAttribute("aria-label") ?? node.textContent.trim(),
          inFrame: !!node.closest(".frame"),
          outline: getComputedStyle(node).outlineStyle !== "none",
        };
      }),
    );
  }
  expect(seen[0].text).toBe("Skip to content");
  expect(seen.map(({ text }) => text)).toEqual(expect.arrayContaining([...chapters, "Replay", "DiffViewer"]));
  expect(seen.filter(({ inFrame, outline }) => inFrame || !outline)).toEqual([]);
});

for (const colorScheme of ["light", "dark"])
  for (const width of [1380, 375])
    test(`no automated accessibility findings, ${colorScheme}, ${width}px`, async ({ page }) => {
      await page.emulateMedia({ ...calm, colorScheme });
      await page.setViewportSize({ width, height: 900 });
      const { show } = await open(page);
      await show();
      await expect(page.locator(".frame")).toHaveAttribute("data-mode", "pause", { timeout: 8000 });
      await page.locator("#components").scrollIntoViewIfNeeded();
      await page.waitForLoadState("networkidle");
      await page.addScriptTag({ path: axePath });
      const found = await page.evaluate(async () => {
        const { violations } = await window.axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
          rules: { "target-size": { enabled: true } },
        });
        return violations.flatMap(({ id, nodes }) =>
          nodes.map(({ html, failureSummary }) => id + ": " + html.slice(0, 140) + " " + failureSummary),
        );
      });
      expect(found).toEqual([]);
    });
