import { test, expect } from "@playwright/test";
import { readBrand, resolveColors } from "../packages/cli/theme.mjs";
import { brands } from "./brands.mjs";
import { installContrast, setTheme } from "./contrast.mjs";

const next = "http://127.0.0.1:3217";
const modes = ["light", "dark"];
const palettes = {
  default: {},
  blue: readBrand(brands.blue),
  yellow: readBrand(brands.yellow),
};
const surface = { light: "rgb(250, 250, 250)", dark: "rgb(0, 0, 0)" };

test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
});

for (const [name, inputs] of Object.entries(palettes))
  for (const mode of modes) {
    test(`${name} colors resolve and keep their contrast in ${mode}`, async ({
      page,
    }) => {
      await page.goto("/docs/reference.html");
      await installContrast(page);
      await setTheme(page, mode, inputs);
      const expected = resolveColors(mode, inputs);
      const actual = await page.evaluate((names) => {
        const probe = document.createElement("i");
        document.querySelector(".site").append(probe);
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d", { willReadFrequently: true });
        const read = (token) => {
          probe.style.color = `var(--nf-${token})`;
          context.fillStyle = getComputedStyle(probe).color;
          context.fillRect(0, 0, 1, 1);
          return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
        };
        const colors = Object.fromEntries(names.map((n) => [n, read(n)]));
        probe.remove();
        return colors;
      }, Object.keys(expected));
      for (const [token, color] of Object.entries(expected))
        color.forEach((channel, i) =>
          expect(
            Math.abs(channel - actual[token][i]),
            token,
          ).toBeLessThanOrEqual(1),
        );

      const { text, edges, rings, marks } = await page.evaluate(() => {
        const scope = ".preview:not(.brand-samples) ";
        const all = (selector) =>
          [...document.querySelectorAll(selector)].filter((el) =>
            el.checkVisibility(),
          );
        const label = (el) => el.outerHTML.slice(0, 140);
        // Nested samples and disabled controls have their own rules.
        const own = (el) =>
          el.closest(".nf-root").classList.contains("site") &&
          !el.closest(":disabled, [aria-disabled='true'], [data-loading]");
        const text = all(scope + "*")
          .filter(
            (el) =>
              own(el) &&
              !el.closest("svg, option") &&
              [...el.childNodes].some(
                (node) => node.nodeType === 3 && node.data.trim(),
              ),
          )
          .map((el) => [
            label(el),
            window.contrast(getComputedStyle(el).color, el),
          ])
          .concat(
            // No border until they are in use, so the text has to stand out.
            all(scope + ".nf-permission-select:enabled").map((el) => [
              label(el),
              window.contrast(getComputedStyle(el).color, el),
            ]),
          );
        const edges = all(
          scope +
            ".nf-box :is(input:not([type=checkbox], [type=radio], [type=range]), select:not(.nf-permission-select, .nf-scope select), textarea):enabled",
        ).map((el) => {
          const color = getComputedStyle(el).borderTopColor;
          return [
            label(el),
            Math.min(
              window.contrast(color, el),
              window.contrast(color, el.parentElement),
            ),
          ];
        });
        const rings = all(
          scope + ":is(button, input, select, textarea, a[href])",
        )
          .filter((el) => own(el) && !el.disabled)
          .map((el) => {
            const inset = parseFloat(getComputedStyle(el).outlineOffset) < 0;
            const color = getComputedStyle(el).getPropertyValue("--nf-focus");
            return [
              label(el),
              window.contrast(color, inset ? el : el.parentElement),
            ];
          });
        const marks = [
          ...all(scope + ".nf-map button[aria-pressed='true']").map((el) => [
            label(el),
            window.contrast(getComputedStyle(el).borderTopColor, el),
          ]),
          ...all(scope + ":is([type=checkbox], [type=radio], [type=range])")
            .filter((el) => getComputedStyle(el).accentColor !== "auto")
            .map((el) => [
              label(el),
              window.contrast(getComputedStyle(el).accentColor, el),
            ]),
        ];
        return { text, edges, rings, marks };
      });
      expect(text.length).toBeGreaterThan(300);
      expect(edges.length).toBeGreaterThan(10);
      expect(rings.length).toBeGreaterThan(100);
      expect(marks.length).toBeGreaterThan(5);
      const low = (items, minimum) =>
        items.filter(([, ratio]) => ratio < minimum);
      expect(low(text, 4.5)).toEqual([]);
      expect(low(edges, 3)).toEqual([]);
      expect(low(rings, 3)).toEqual([]);
      expect(low(marks, 3)).toEqual([]);
    });

    test(`${name} chart series stay visible in ${mode}`, async ({ page }) => {
      await page.goto("/docs/reference.html#ChartPanel");
      await installContrast(page);
      await setTheme(page, mode, inputs);
      const series = await page
        .locator("#ChartPanel .nf-key i")
        .evaluateAll((nodes) =>
          nodes.map((node) => [
            node.style.background,
            // The comparison period has a pale fill in a full outline.
            window.contrast(
              node.style.outline
                ? getComputedStyle(node).outlineColor
                : getComputedStyle(node).backgroundColor,
              node.closest(".nf-box"),
            ),
          ]),
        );
      const categorical = series.filter(([value]) => /chart/.test(value));
      expect(categorical.length).toBeGreaterThan(0);
      for (const [value, ratio] of categorical)
        expect(ratio, value).toBeGreaterThanOrEqual(3);
    });
  }

test("brand inputs reach nested themes, tokens stay on their own theme", async ({
  page,
}) => {
  await page.goto("/docs/reference.html");
  const result = await page.evaluate(() => {
    const host = document.createElement("div");
    const sheet = document.createElement("style");
    // Written before the dark theme redefined paper, so it only affects light.
    sheet.textContent = ".custom { --nf-paper: rgb(1, 2, 3) }";
    host.innerHTML = `
      <div class="nf-root" data-theme="light" id="outer" style="--nf-accent: rgb(9, 9, 9)">
        <div class="nf-root" data-theme="dark" id="inner"></div>
      </div>
      <div class="nf-root custom" data-theme="light" id="class-light"></div>
      <div class="nf-root custom" data-theme="dark" id="class-dark"></div>
      <div class="nf-root" data-theme="light" id="reset"
        style="--nf-brand-light-ink: initial; --nf-brand-light-accent: initial"></div>`;
    host.style.cssText = `
      --nf-brand-light-accent: rgb(10, 20, 30);
      --nf-brand-dark-accent: rgb(40, 50, 60);
      --nf-brand-light-ink: rgb(0, 0, 100);
      --nf-brand-light-surface: rgb(200, 200, 200);
      --nf-brand-light-line: rgb(5, 6, 7);`;
    document.body.append(sheet, host);
    const read = (id, token) => {
      const probe = document.createElement("i");
      probe.style.color = `var(--nf-${token})`;
      document.getElementById(id).append(probe);
      const { color } = getComputedStyle(probe);
      probe.remove();
      return color;
    };
    return {
      token: read("outer", "accent"),
      nested: read("inner", "accent"),
      input: read("class-light", "accent"),
      derived: read("outer", "sub"),
      explicit: read("outer", "line"),
      underived: read("inner", "sub"),
      classLight: read("class-light", "paper"),
      classDark: read("class-dark", "paper"),
      resetAccent: read("reset", "accent"),
      resetSub: read("reset", "sub"),
    };
  });
  expect(result).toEqual({
    token: "rgb(9, 9, 9)",
    nested: "rgb(40, 50, 60)",
    input: "rgb(10, 20, 30)",
    derived: expect.stringMatching(/^color\(srgb 0\.18/),
    explicit: "rgb(5, 6, 7)",
    underived: "rgb(161, 161, 161)",
    classLight: "rgb(1, 2, 3)",
    classDark: "rgb(0, 0, 0)",
    resetAccent: "rgb(23, 23, 23)",
    resetSub: "rgb(77, 77, 77)",
  });
});

test("font, type, radius, chart and overlay inputs reach components", async ({
  page,
}) => {
  await page.goto("/docs/reference.html#ChartPanel");
  await setTheme(page, "light", {
    "--nf-brand-font-ui": "__Generated_a1b2c3, __Generated_Fallback_a1b2c3",
    "--nf-brand-font-heading": "Display",
    "--nf-brand-font-mono": "Mono",
    "--nf-brand-text-sm": "15px",
    "--nf-brand-radius": "0px",
    "--nf-brand-light-chart-1": "rgb(1, 1, 1)",
    "--nf-brand-light-backdrop": "rgb(2, 2, 2)",
  });
  const button = page.locator("#Button .nf-button").first();
  await expect(button).toHaveCSS(
    "font-family",
    "__Generated_a1b2c3, __Generated_Fallback_a1b2c3, system-ui, sans-serif",
  );
  await expect(button).toHaveCSS("font-size", "15px");
  await expect(button).toHaveCSS("border-radius", "0px");
  await expect(page.locator("#ChartPanel .nf-chart-head strong").first()).toHaveCSS(
    "font-family",
    /^Display, /,
  );
  await expect(page.locator(".nf-observe code").first()).toHaveCSS(
    "font-family",
    "Mono, ui-monospace, monospace",
  );
  await expect(page.locator("#ChartPanel .nf-key i").first()).toHaveCSS(
    "background-color",
    "rgb(1, 1, 1)",
  );
  const backdrop = await page
    .locator(".site")
    .evaluate((el) => getComputedStyle(el).getPropertyValue("--nf-backdrop"));
  expect(backdrop.trim()).toBe("rgb(2, 2, 2)");
});

const scope = (page, name) => page.getByRole("group", { name, exact: true });
// The App Router page sets data-theme="system" on html, the Pages Router "dark".
for (const [route, host] of [
  ["/theme", "system"],
  ["/theme-classic", "dark"],
])
  for (const device of modes)
    test(`${route} paints every mode without JavaScript on a ${device} device`, async ({
      browser,
    }) => {
      const context = await browser.newContext({
        javaScriptEnabled: false,
        colorScheme: device,
      });
      try {
        const page = await context.newPage();
        await page.goto(next + route);
        const root = host === "system" ? device : host;
        for (const [name, mode] of [
          ["Default", "light"],
          ["Device", device],
          ["Page", root],
          ["Dark override", "dark"],
          ["Inside dark", "dark"],
          ["Light override", "light"],
          ["Inside light", "light"],
        ]) {
          await expect(scope(page, name), name).toHaveCSS("color-scheme", mode);
          await expect(scope(page, name), name).toHaveCSS(
            "background-color",
            surface[mode],
          );
        }
        await expect(
          scope(page, "Inside dark").getByRole("button").first(),
        ).toHaveCSS("background-color", "rgb(122, 162, 255)");
        if (route === "/theme")
          expect(
            await scope(page, "Default").evaluate(
              (el) => getComputedStyle(el).fontFamily,
            ),
          ).not.toContain("Instrument Sans Variable");
      } finally {
        await context.close();
      }
    });

test("system and inherited themes follow a device change after hydration", async ({
  page,
}) => {
  const problems = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(next + "/theme");
  for (const mode of ["dark", "light"]) {
    await page.emulateMedia({ colorScheme: mode });
    for (const name of ["Device", "Page"])
      await expect(scope(page, name)).toHaveCSS("color-scheme", mode);
    await expect(scope(page, "Default")).toHaveCSS("color-scheme", "light");
    await expect(scope(page, "Inside dark")).toHaveCSS("color-scheme", "dark");
  }
  expect(problems).toEqual([]);
});

test("a host script applies a saved preference under a strict policy", async ({
  page,
}) => {
  await page.goto("/docs/reference.html");
  const stylesheet = await page
    .locator('link[rel="stylesheet"]')
    .first()
    .evaluate((el) => el.href);
  await page.route("**/saved-theme", (route) =>
    route.fulfill({
      contentType: "text/html",
      headers: {
        "content-security-policy":
          "default-src 'none'; style-src 'self'; script-src 'nonce-host'",
      },
      body: `<!doctype html><html data-theme="system"><head>
        <script nonce="host">
          const saved = localStorage.getItem("theme")
          if (saved === "light" || saved === "dark")
            document.documentElement.dataset.theme = saved
        </script>
        <link rel="stylesheet" href="${stylesheet}"></head>
        <body><div class="nf-root" data-theme="inherit">Saved</div></body></html>`,
    }),
  );
  await page.emulateMedia({ colorScheme: "light" });
  for (const saved of ["dark", "light", null]) {
    await page.evaluate(
      (value) =>
        value === null
          ? localStorage.removeItem("theme")
          : localStorage.setItem("theme", value),
      saved,
    );
    await page.goto("/saved-theme");
    await expect(page.getByText("Saved")).toHaveCSS(
      "color-scheme",
      saved ?? "light",
    );
  }
});
