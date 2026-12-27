import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { Theme } from "@noxfabric/ui";
import manifest from "@noxfabric/ui/components.json" with { type: "json" };
import {
  brandInputs,
  expressions,
  themedLight,
  themedNames,
  tokens,
} from "../packages/theme-tokens.mjs";
import { contrastRatio, parseColor } from "../packages/cli/color.mjs";
import {
  checkContrast,
  createTheme,
  readBrand,
} from "../packages/cli/theme.mjs";
import { brands } from "./brands.mjs";

const css = readFileSync(
  new URL("../packages/ui/src/styles.css", import.meta.url),
  "utf8",
);
const names = (groups) => groups.flatMap((group) => group.tokens).sort();

test("theme modes are plain attributes with light as the default", () => {
  assert.match(render(h(Theme)), /data-theme="light"/);
  for (const theme of ["dark", "system", "inherit"]) {
    const html = render(h(Theme, { theme }));
    assert.match(html, new RegExp(`data-theme="${theme}"`));
    assert.doesNotMatch(html, /<script|<style/);
  }
});
test("the shared mode block repeats the light defaults exactly", () => {
  for (const [name, value] of Object.entries(themedLight))
    assert.equal(value, expressions.light[name], name);
});
test("the catalog lists every token and which have brand inputs", () => {
  const { groups } = manifest.theming;
  assert.deepEqual(names(groups), Object.keys(tokens.light).sort());
  assert.deepEqual(names(groups.filter((g) => g.perTheme)), themedNames.sort());
  const shared = Object.keys(tokens.light).filter((name) =>
    /^--nf-(font|text|radius)/.test(name),
  );
  assert.deepEqual(
    [...brandInputs].sort(),
    [
      ...themedNames.flatMap((name) =>
        ["light", "dark"].map((mode) =>
          name.replace("--nf-", `--nf-brand-${mode}-`),
        ),
      ),
      ...shared.map((name) => name.replace("--nf-", "--nf-brand-")),
    ].sort(),
  );
});
test("component rules take colors, type, fonts and radii from tokens", () => {
  const rules = css
    .slice(css.indexOf('.nf-root[data-density="compact"]'))
    .replace(/\/\*[\s\S]*?\*\//g, "");
  // Circles and square edges are geometry, not a corner radius.
  assert.deepEqual(
    [...rules.matchAll(/border-radius:\s*([^;]+);/g)]
      .map(([, value]) => value)
      .filter((value) => !/^(50%|0)$|^var\(--nf-radius/.test(value)),
    [],
  );
  for (const literal of [
    /#[\da-f]{3,8}\b|hsl\(|rgb\(|\b(white|black)\b(?!-)/gi,
    /font-size:\s*[\d.]+|font:\s*[\d.]+/g,
    /"(Instrument Sans|Commit Mono)/g,
  ])
    assert.deepEqual(rules.match(literal), null);
  for (const [name] of rules.matchAll(/--nf-(?!brand)[\w-]+(?=[,)])/g))
    assert.ok(
      name in tokens.light ||
        rules.includes(name + ":") ||
        /outline/.test(name),
      name,
    );
});
test("defaults and tested brands pass every contrast check", () => {
  for (const mode of ["light", "dark"])
    for (const inputs of [{}, ...Object.values(brands).map(readBrand)])
      for (const check of checkContrast(mode, inputs))
        assert.ok(check.passes, JSON.stringify(check));
});
test("contrast and color math match reference values", () => {
  const ratio = (a, b) => contrastRatio(parseColor(a), parseColor(b));
  assert.equal(ratio("#000", "#fff"), 21);
  assert.equal(ratio("#777777", "#ffffff").toFixed(2), "4.48");
  assert.deepEqual(
    parseColor("hsl(120 100% 50%)").map(Math.round),
    [0, 255, 0],
  );
  assert.deepEqual(
    parseColor(
      "color-mix(in srgb, #fff 25%, color-mix(in srgb, #fff 0%, #000))",
    ),
    [63.75, 63.75, 63.75],
  );
  assert.throws(() => parseColor("rebeccapurple"), /Unsupported/);
});
test("a pale accent is reported instead of accepted silently", () => {
  const { css, checks } = createTheme({ light: { accent: "#facc15" } });
  assert.equal(css, ":root {\n  --nf-brand-light-accent: #facc15;\n}\n");
  assert.deepEqual(
    checks.filter((c) => !c.passes).map((c) => [c.theme, c.foreground]),
    [
      ["light", "on-accent"],
      ["light", "accent-ink"],
      ["light", "accent-ink"],
    ],
  );
});
test("the CLI prints clean CSS, reports findings and rejects bad input", () => {
  const directory = mkdtempSync(join(tmpdir(), "nf-brand-"));
  const file = join(directory, "brand.json");
  const run = (source, ...args) => {
    writeFileSync(file, source);
    return spawnSync(
      process.execPath,
      ["packages/cli/cli.mjs", "theme", file, ...args],
      { encoding: "utf8" },
    );
  };
  try {
    const low = run('{"light":{"accent":"#facc15"}}');
    assert.equal(low.status, 0);
    assert.equal(
      low.stdout,
      ":root {\n  --nf-brand-light-accent: #facc15;\n}\n",
    );
    assert.match(low.stderr, /Low contrast in light: on-accent on accent/);
    assert.match(low.stderr, /test your own screens/);
    const json = JSON.parse(run(JSON.stringify(brands.blue), "--json").stdout);
    assert.ok(json.checks.length && json.checks.every((c) => c.passes));
    for (const [source, message] of [
      ["{", /Could not create/],
      ["[]", /JSON object/],
      ["{}", /no colors/],
      ['{"dim":{}}', /Unknown theme/],
      ['{"light":{"acent":"#fff"}}', /Unknown color/],
      ['{"light":{"accent":"red;}*{display:none"}}', /#rgb or #rrggbb/],
    ]) {
      const result = run(source);
      assert.equal(result.status, 1, source);
      assert.equal(result.stdout, "", source);
      assert.match(result.stderr, message);
    }
  } finally {
    rmSync(directory, { recursive: true });
  }
  assert.match(
    execFileSync(process.execPath, ["packages/cli/cli.mjs", "help"], {
      encoding: "utf8",
    }),
    /noxfabric theme <brand\.json>/,
  );
});
