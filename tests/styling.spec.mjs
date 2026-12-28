import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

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
