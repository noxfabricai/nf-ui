import { test, expect } from "@playwright/test";

const preview = async (page, name) => {
  await page.goto("/docs/#" + name);
  const el = page.locator("#" + name + " .preview");
  await el.scrollIntoViewIfNeeded();
  return el;
};

// Resolves any CSS color, including color-mix(), and composites backgrounds.
async function installContrast(page) {
  await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const paint = (colors) => {
      context.clearRect(0, 0, 1, 1);
      for (const color of colors) {
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
      }
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const luminance = (rgb) => {
      const [r, g, b] = rgb.map((v) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const layers = (node) => {
      const found = ["white"];
      const chain = [];
      for (let el = node; el; el = el.parentElement) chain.unshift(el);
      for (const el of chain) found.push(getComputedStyle(el).backgroundColor);
      return found;
    };
    window.contrast = (color, node) => {
      const under = layers(node);
      const [a, b] = [
        luminance(paint([...under, color])),
        luminance(paint(under)),
      ];
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    };
  });
}
const setTheme = (page, theme, accent) =>
  page.evaluate(
    ([theme, accent]) => {
      const site = document.querySelector(".site");
      site.removeAttribute("data-follow-system");
      site.dataset.theme = theme;
      if (accent) site.style.setProperty("--nf-accent", accent);
      else site.style.removeProperty("--nf-accent");
    },
    [theme, accent],
  );

test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
});

for (const theme of ["light", "dark"]) {
  test(
    "text and control boundaries keep their contrast in " + theme,
    async ({ page }) => {
      await preview(page, "Button");
      await installContrast(page);
      await setTheme(page, theme);
      const text = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            "#StatusIndicator .preview .nf-status, #Button .preview .nf-button:not([data-loading])",
          ),
        ].map((el) => [
          el.textContent || el.getAttribute("aria-label"),
          window.contrast(getComputedStyle(el).color, el),
        ]),
      );
      expect(text.length).toBeGreaterThan(15);
      for (const [label, ratio] of text)
        expect(ratio, label).toBeGreaterThanOrEqual(4.5);
      const edges = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            ".preview .nf-box :is(input:not([type=checkbox], [type=radio], [type=range]), select, textarea):enabled",
          ),
        ]
          .filter((el) => el.checkVisibility())
          .map((el) => {
            const color = getComputedStyle(el).borderTopColor;
            return [
              el.outerHTML.slice(0, 80),
              window.contrast(color, el),
              window.contrast(color, el.parentElement),
            ];
          }),
      );
      expect(edges.length).toBeGreaterThan(10);
      for (const [label, inside, outside] of edges)
        expect(Math.min(inside, outside), label).toBeGreaterThanOrEqual(3);
    },
  );

  for (const accent of [undefined, "#2563eb", "#facc15"])
    test(`focus stays visible in ${theme} with ${accent ?? "the default"} accent`, async ({
      page,
    }) => {
      await preview(page, "Button");
      await installContrast(page);
      await setTheme(page, theme, accent);
      await page.keyboard.press("Tab");
      const rings = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            ".preview :is(button, input, select, textarea, a[href], [tabindex='0'])",
          ),
        ]
          .filter((el) => !el.disabled && el.checkVisibility())
          .flatMap((el) => {
            el.focus({ preventScroll: true });
            if (document.activeElement !== el) return [];
            const style = getComputedStyle(el);
            const inset = parseFloat(style.outlineOffset) < 0;
            return [
              {
                label: el.outerHTML.slice(0, 120),
                style: style.outlineStyle,
                width: parseFloat(style.outlineWidth),
                ratio: window.contrast(
                  style.outlineColor,
                  inset ? el : el.parentElement,
                ),
              },
            ];
          }),
      );
      expect(rings.length).toBeGreaterThan(100);
      for (const ring of rings) {
        expect(ring.style, ring.label).toBe("solid");
        expect(ring.width, ring.label).toBeGreaterThanOrEqual(2);
        expect(ring.ratio, ring.label).toBeGreaterThanOrEqual(3);
      }
    });
}

test("the focus token can be overridden without changing the accent", async ({
  page,
}) => {
  const el = await preview(page, "Button");
  await page.evaluate(() =>
    document.querySelector(".site").style.setProperty("--nf-focus", "#c026d3"),
  );
  await page.keyboard.press("Tab");
  const primary = el.getByRole("button", { name: "Save view" });
  await primary.focus();
  await expect(primary).toHaveCSS("outline-color", "rgb(192, 38, 211)");
  await expect(primary).toHaveCSS("background-color", "rgb(23, 23, 23)");
});

test("disabled buttons look the same for every tone", async ({ page }) => {
  const el = await preview(page, "Button");
  const styles = [];
  for (const name of ["Publish", "Reset", "Revoke key"]) {
    const button = el.getByRole("button", { name });
    await expect(button).toBeDisabled();
    styles.push(
      await button.evaluate((node) => {
        const { color, backgroundColor, borderColor, opacity } =
          getComputedStyle(node);
        return { color, backgroundColor, borderColor, opacity };
      }),
    );
  }
  expect(styles[1]).toEqual(styles[0]);
  expect(styles[2]).toEqual(styles[0]);
  expect(styles[0].opacity).toBe("1");
});

test("loading keeps the button width and name and shows an indicator", async ({
  page,
}) => {
  const el = await preview(page, "Button");
  const save = el.getByRole("button", { name: "Save view", exact: true });
  const before = await save.boundingBox();
  await save.click();
  await expect(save).toHaveAttribute("aria-busy", "true");
  await expect(save).toBeDisabled();
  await expect(save.locator(".nf-spinner")).toBeVisible();
  const during = await save.boundingBox();
  expect(during.width).toBeCloseTo(before.width, 1);
  expect(during.height).toBeCloseTo(before.height, 1);
  await expect(save).toBeEnabled();
  await expect(save.locator(".nf-spinner")).toHaveCount(0);
});

test("copy feedback keeps the width, including the icon-only form", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.copies = [];
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          if (window.failCopy) throw Error("Denied");
          window.copies.push(text);
        },
      },
    });
  });
  const el = await preview(page, "CopyButton");
  const buttons = el.getByRole("button");
  for (const [index, name] of [
    [0, "Copy ID"],
    [1, "Copy message ID"],
  ]) {
    const button = buttons.nth(index);
    await expect(button).toHaveAccessibleName(name);
    const { width } = await button.boundingBox();
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(button).toHaveAccessibleName("Copied");
    expect((await button.boundingBox()).width).toBeCloseTo(width, 1);
  }
  await page.evaluate(() => (window.failCopy = true));
  await buttons.nth(1).click();
  await expect(buttons.nth(1)).toHaveAccessibleName("Copy failed");
  expect(await page.evaluate(() => window.copies)).toEqual([
    "msg_01JBDUF8ZJ",
    "msg_01JBDUF8ZJ",
  ]);
});

test("small and icon-only buttons meet the minimum target size", async ({
  browser,
  page,
}) => {
  const sizes = (el) =>
    el
      .locator('.nf-button[data-size="small"], .nf-button[data-icon-only]')
      .evaluateAll((nodes) =>
        nodes.map((node) => {
          const { width, height } = node.getBoundingClientRect();
          return Math.min(width, height);
        }),
      );
  const el = await preview(page, "Button");
  await page.locator(".site").evaluate((n) => (n.dataset.density = "compact"));
  const fine = await sizes(el);
  expect(fine).toHaveLength(5);
  for (const size of fine) expect(size).toBeGreaterThanOrEqual(24);
  const context = await browser.newContext({
    viewport: { width: 375, height: 800 },
    hasTouch: true,
    isMobile: true,
  });
  const touch = await context.newPage();
  for (const size of await sizes(await preview(touch, "Button")))
    expect(size).toBeGreaterThanOrEqual(44);
  await context.close();
});

test("status text shares its baseline with adjacent text", async ({ page }) => {
  await preview(page, "StatusIndicator");
  const results = await page.evaluate(() => {
    const host = document.querySelector("#StatusIndicator .preview");
    const source = host.querySelector(".nf-status");
    return [13, 14].map((size) => {
      const line = document.createElement("p");
      line.style.fontSize = size + "px";
      const probe = () => {
        const mark = document.createElement("span");
        mark.style.cssText = "display:inline-block;width:1px;height:0";
        return mark;
      };
      const status = source.cloneNode(true);
      const label = document.createElement("span");
      const [outer, inner] = [probe(), probe()];
      label.append("Delivered", inner);
      status.lastChild.replaceWith(label);
      line.append("Orders ", outer, status);
      host.append(line);
      const result = {
        offset:
          outer.getBoundingClientRect().bottom -
          inner.getBoundingClientRect().bottom,
        height: status.getBoundingClientRect().height,
      };
      line.remove();
      return result;
    });
  });
  for (const { offset, height } of results) {
    expect(Math.abs(offset)).toBeLessThan(0.6);
    expect(height).toBe(22);
  }
});

for (const [device, width] of [
  ["desktop", 1380],
  ["mobile", 375],
])
  test(
    "breadcrumbs are a labelled landmark with one current item on " + device,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      const el = await preview(page, "Navigation");
      const crumbs = el.getByRole("navigation", { name: "Breadcrumbs" });
      await expect(crumbs.getByRole("list")).toHaveCount(1);
      await expect(crumbs.getByRole("listitem")).toHaveCount(2);
      const current = crumbs.locator('[aria-current="page"]');
      await expect(current).toHaveCount(1);
      await expect(current).toHaveAccessibleName("Logs");
      const parent = crumbs.getByRole("button", { name: "Email" });
      await current.focus();
      await page.keyboard.press("Shift+Tab");
      await expect(parent).toBeFocused();
      await expect(parent).toHaveCSS("outline-style", "solid");
      await page.keyboard.press("Enter");
      await expect(crumbs.getByRole("listitem")).toHaveCount(1);
      await expect(parent).toBeFocused();
      await expect(parent).toHaveAttribute("aria-current", "page");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    },
  );

for (const route of ["/", "/classic"])
  test(
    "Next.js renders the foundation additions on " + route,
    async ({ page }) => {
      await page.goto("http://127.0.0.1:3217" + route);
      const icon = page.getByRole("button", {
        name: route === "/" ? "Copy ID" : "Refresh status",
        exact: true,
      });
      const box = await icon.boundingBox();
      expect(box.width).toBeCloseTo(box.height, 0);
      expect(box.height).toBeGreaterThanOrEqual(24);
      if (route === "/")
        await expect(page.getByText("Median latency")).toBeVisible();
    },
  );
