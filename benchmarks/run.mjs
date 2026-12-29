/**
 * Measures the components at the sizes in cases.jsx with a production build in
 * headless Chromium. `npm run bench` prints the medians and saves them for the
 * docs. Add `-- --quick` to run each case once without saving.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { cpus, platform, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { version as react } from "react";
import { build, preview } from "vite";

const quick = process.argv.includes("--quick");
const warmups = quick ? 0 : 2,
  runs = quick ? 1 : 9;
const folder = fileURLToPath(new URL(".", import.meta.url));
const outDir = mkdtempSync(join(tmpdir(), "nf-ui-bench-"));
const median = (values) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const round = (value) => Math.round(value * 10) / 10;

let server, browser;
try {
  const shared = { root: folder, configFile: false, logLevel: "warn" };
  await build({
    ...shared,
    // The "use client" markers mean nothing in a browser build.
    logLevel: "error",
    build: { outDir, emptyOutDir: true, chunkSizeWarningLimit: 5000 },
  });
  server = await preview({
    ...shared,
    build: { outDir },
    preview: { host: "127.0.0.1", port: 4463 },
  });
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  const open = async () => {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 900 },
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(server.resolvedUrls.local[0]);
    return { page, errors };
  };
  const first = await open();
  const cases = await first.page.evaluate(() => window.benchmarks.cases);
  await first.page.close();
  const results = [];
  for (const [index, test] of cases.entries()) {
    // A new page, so that no case pays for the memory of another one.
    const { page, errors } = await open();
    const samples = [];
    for (let i = 0; i < warmups + runs; i++) {
      const sample = await page.evaluate(
        (n) => window.benchmarks.measure(n),
        index,
      );
      if (i >= warmups) samples.push(sample);
    }
    if (errors.length) throw Error(test.component + ": " + errors.join("\n"));
    await page.close();
    results.push({
      ...test,
      renderMs: round(median(samples.map((s) => s.render))),
      interactionMs: round(median(samples.map((s) => s.interaction))),
      elements: samples[0].nodes,
    });
  }
  console.table(
    results.map(({ component, size, interaction, ...rest }) => ({
      component,
      size,
      renderMs: rest.renderMs,
      interaction,
      interactionMs: rest.interactionMs,
      elements: rest.elements,
    })),
  );
  if (!quick) {
    writeFileSync(
      join(folder, "results.json"),
      JSON.stringify(
        {
          measured: new Date().toISOString().slice(0, 10),
          runs,
          environment: {
            cpu: cpus()[0].model.trim(),
            system: platform(),
            node: process.versions.node,
            chromium: browser.version(),
            react,
          },
          results,
        },
        null,
        2,
      ) + "\n",
    );
  }
} finally {
  await browser?.close();
  await server?.close();
  rmSync(outDir, { recursive: true, force: true });
}
