import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, test } from "@playwright/test";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const names = JSON.parse(
  readFileSync(new URL("../packages/ui/components.json", import.meta.url)),
).components.map((component) => component.name);
const previewOf = (name) => `[id="${name}"] .preview`;
const modes = ["light", "dark"].flatMap((theme) =>
  ["comfortable", "compact"].map((density) => ({ theme, density })),
);
/** Rules for WCAG 2.2 levels A and AA. docs/accessibility.md lists the gaps. */
const options = {
  runOnly: {
    type: "tag",
    values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
  },
  // This rule is off by default.
  rules: { "target-size": { enabled: true } },
};
/** Findings that were reviewed, with the reason. */
const reviewed = [
  {
    // The count is not part of the label. The description of the link reads it
    // in words, so a changing count does not rename the link.
    rule: "label-content-name-mismatch",
    component: "Navigation",
    html: "nf-badge",
  },
];

/** One line for each problem that is not reviewed. */
async function audit(page, components, state) {
  const found = await page.evaluate(
    async ([include, options]) => {
      const { violations } = await window.axe.run({ include }, options);
      return violations.flatMap(({ id, nodes }) =>
        nodes.map(({ element, html, any, all, none }) => ({
          rule: id,
          component: element.closest("section[id]").id,
          html,
          message: [...any, ...all, ...none][0]?.message,
        })),
      );
    },
    [
      components.map((name) => [previewOf(name)]),
      { ...options, resultTypes: ["violations"], elementRef: true },
    ],
  );
  return found
    .filter(
      ({ rule, component, html }) =>
        !reviewed.some(
          (item) =>
            item.rule === rule &&
            item.component === component &&
            html.includes(item.html),
        ),
    )
    .map(
      ({ rule, component, html, message }) =>
        `${component}, ${state}: ${rule}, ${message} ${html.slice(0, 160)}`,
    );
}
const setMode = (page, { theme, density }) =>
  page.evaluate(
    ([theme, density]) => {
      for (const root of document.querySelectorAll(".nf-root")) {
        root.dataset.theme = theme;
        root.dataset.density = density;
      }
    },
    [theme, density],
  );
async function open(page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/docs/reference.html", { waitUntil: "networkidle" });
  await page.addScriptTag({ path: axePath });
}

// Slower runners set TEST_TIMEOUT_FACTOR to give these long tests more time.
const slow = Number(process.env.TEST_TIMEOUT_FACTOR || 1);

test.describe.configure({ mode: "parallel" });

for (const mode of modes)
  test(`every component passes the automated rules in ${mode.theme} ${mode.density}`, async ({
    page,
  }) => {
    test.setTimeout(60000 * slow);
    await open(page);
    await setMode(page, mode);
    for (const name of names)
      await expect(page.locator(previewOf(name)), name).toBeAttached();
    expect(await audit(page, names, "at first")).toEqual([]);
  });

const groups = Array.from({ length: 8 }, (_, group) =>
  names.filter((_, i) => i % 8 === group),
);
for (const [group, components] of groups.entries())
  test(`components pass after their buttons are used, group ${group + 1}`, async ({
    page,
  }) => {
    test.setTimeout(90000 * slow);
    await open(page);
    // Loading can take longer on a busy computer, so the short limit starts here.
    page.setDefaultTimeout(1500);
    const problems = [];
    for (const name of components) {
      const buttons = page.locator(previewOf(name)).locator("button:visible:enabled");
      const count = Math.min(await buttons.count(), 8);
      for (let i = 0; i < count; i++) {
        // An earlier click can remove or cover a button.
        const button = buttons.nth(i);
        const used = await button
          .innerText({ timeout: 300 })
          .then(async (text) => {
            await button.click({ timeout: 800 });
            return text;
          })
          .catch(() => undefined);
        if (used === undefined) continue;
        const dialog = page.locator("dialog[open]");
        const isOpen = (await dialog.count()) > 0;
        for (const mode of isOpen ? modes : [modes[0]]) {
          await setMode(page, mode);
          problems.push(
            ...(await audit(page, [name], `${mode.theme} after "${used}"`)),
          );
        }
        await setMode(page, modes[0]);
        if (isOpen) {
          await page.keyboard.press("Escape");
          await expect(dialog, `${name} closes with Escape`).toHaveCount(0);
        }
      }
    }
    expect([...new Set(problems)]).toEqual([]);
  });

test("Tab reaches every control, shows the focus and leaves each component", async ({
  page,
}) => {
  test.setTimeout(90000 * slow);
  await open(page);
  const problems = [];
  for (const name of names) {
    const preview = page.locator(previewOf(name));
    // Virtual rows appear while Tab moves, so their number is not fixed.
    if (name === "DataTable")
      await preview.getByRole("button", { name: "Use paged table" }).click();
    const count = await preview.evaluate((element) => {
      const controls = [
        ...element.querySelectorAll(
          "a[href],button,input,select,textarea,summary,[tabindex]",
        ),
      ].filter(
        (control) =>
          control.tabIndex >= 0 &&
          !control.matches(":disabled") &&
          control.checkVisibility({ visibilityProperty: true }),
      );
      controls.forEach((control, i) => (control.dataset.stop = i));
      document.querySelector("#before-preview")?.remove();
      const start = document.createElement("button");
      start.id = "before-preview";
      element.before(start);
      start.focus();
      return controls.length;
    });
    const reached = new Set();
    const visible = new Set();
    let left = false;
    // Date inputs have several stops, and scroll areas have one of their own.
    for (let i = 0; i < count * 2 + 20 && !left; i++) {
      await page.keyboard.press("Tab");
      const stop = await preview.evaluate((element) => {
        const active = document.activeElement;
        if (!element.contains(active)) return null;
        const { outlineStyle, outlineWidth, boxShadow } =
          getComputedStyle(active);
        return {
          id: active.dataset.stop,
          ring:
            (outlineStyle !== "none" && parseFloat(outlineWidth) > 0) ||
            boxShadow !== "none",
        };
      });
      if (!stop) left = true;
      else {
        reached.add(stop.id);
        if (stop.ring) visible.add(stop.id);
      }
    }
    if (!left) problems.push(`${name} holds the focus`);
    problems.push(
      ...(await preview.evaluate(
        (element, [name, reached, visible]) =>
          [...element.querySelectorAll("[data-stop]")].flatMap((control) => {
            const text = control.outerHTML.slice(0, 160);
            // Tab reaches one radio button of a group.
            if (control.type === "radio") return [];
            if (!reached.includes(control.dataset.stop))
              return [`${name} skips ${text}`];
            return visible.includes(control.dataset.stop)
              ? []
              : [`${name} hides the focus on ${text}`];
          }),
        [name, [...reached], [...visible]],
      )),
    );
  }
  expect(problems).toEqual([]);
});
