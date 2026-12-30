import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const styles = readFileSync(
  new URL("../packages/ui/dist/styles.css", import.meta.url),
  "utf8",
);
const layered = readFileSync(
  new URL("../packages/ui/dist/styles.layer.css", import.meta.url),
  "utf8",
);

test("host utilities override nf-ui in the documented layer order", async ({ page }) => {
  await page.setContent(`
    <style>
      @layer theme, base, nf-ui, components, utilities;
      ${layered}
      @layer utilities {
        [data-nf-part="panel"] { border-radius: 12px; }
      }
    </style>
    <div class="nf-root" data-theme="light">
      <section class="nf-box nf-panel" data-nf-part="panel">Overview</section>
    </div>
  `);
  const panel = page.locator('[data-nf-part="panel"]');
  await expect(panel).toHaveCSS("border-radius", "12px");
  await expect(panel).toHaveCSS("border-top-style", "solid");
});

test("links and buttons have the same height without a CSS reset", async ({ page }) => {
  for (const density of ["comfortable", "compact"])
    for (const size of ["medium", "small"]) {
      await page.setContent(`
        <style>${styles}</style>
        <div class="nf-root" data-theme="light" data-density="${density}">
          <a class="nf-button" data-size="${size}" href="#docs">Docs</a>
          <button class="nf-button" data-size="${size}">Save</button>
        </div>
      `);
      const [link, button] = await page
        .locator(".nf-button")
        .evaluateAll((nodes) => nodes.map((node) => node.offsetHeight));
      expect(link, density + " " + size).toBe(button);
    }
});

for (const url of [
  "http://127.0.0.1:3217/budgets",
  "http://127.0.0.1:3217/budgets-classic",
  "/docs/reference.html#BudgetManager",
])
  test(`host attributes reach the root of a component on ${url}`, async ({ page }) => {
    const problems = [];
    page.on("console", (message) => {
      // React reports a difference between the server and the client here.
      if (/react|hydrat/i.test(message.text())) problems.push(message.text());
    });
    await page.goto(url);
    const budget = page.getByTestId("dark-budget");
    await expect(budget).toHaveAttribute("data-nf-part", "panel");
    await expect(budget).toHaveAttribute("data-team", "platform");
    await expect(budget).toHaveClass(/nf-panel .*budget-card/);
    await expect(budget).toHaveCSS("border-radius", "12px");
    await expect(budget).toHaveAccessibleDescription(
      "Budgets cover the whole team.",
    );
    // Its own behavior still works.
    await budget.getByLabel("Alert threshold").fill("110");
    await budget.getByLabel("Alert threshold").press("Enter");
    await expect(budget.getByLabel("Alert threshold")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(problems).toEqual([]);
  });
