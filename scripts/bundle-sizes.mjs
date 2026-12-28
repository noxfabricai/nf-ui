import { build } from "esbuild";
import { gzipSync } from "node:zlib";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as ui from "@noxfabric/ui";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const budgetPath = resolve(root, "bundle-budgets.json");
const args = process.argv.slice(2);
const reportIndex = args.indexOf("--report");
const reportPath = reportIndex < 0 ? null : resolve(root, args[reportIndex + 1]);
if (reportIndex >= 0 && !args[reportIndex + 1])
  throw new Error("--report needs an output path");

const sizes = {};
const totals = (bytes) => ({ minified: bytes.length, gzip: gzipSync(bytes).length });
const common = {
  bundle: true, write: false, minify: true, logLevel: "silent",
  legalComments: "none", platform: "browser",
  external: ["react", "react-dom", "react/jsx-runtime", "react-dom/client"],
};
for (const name of Object.keys(ui).sort()) {
  const result = await build({
    ...common, format: "esm", metafile: true,
    stdin: {
      contents: `export { ${name} } from "@noxfabric/ui";`,
      sourcefile: `${name}.js`, resolveDir: root,
    },
  });
  sizes[name] = totals(result.outputFiles[0].contents);
  if (name === "Button") {
    const included = Object.values(result.metafile.outputs).flatMap((output) =>
      Object.entries(output.inputs)
        .filter(([, data]) => data.bytesInOutput > 0)
        .map(([path]) => path),
    );
    for (const unrelated of ["dist/table.js", "dist/metrics.js", "dist/graph.js"])
      if (included.some((path) => path.endsWith(unrelated)))
        throw new Error(`Button import includes unrelated ${unrelated}`);
  }
}
const css = await build({
  ...common, entryPoints: [resolve(root, "packages/ui/dist/styles.css")],
  loader: { ".css": "css" },
});
sizes["styles.css"] = totals(css.outputFiles[0].contents);

if (args.includes("--write-budgets")) {
  // A budget increase changes this tracked file and requires review.
  const budgets = Object.fromEntries(Object.entries(sizes).map(([name, size]) => [
    name,
    {
      minified: Math.ceil((size.minified * 1.2 + 512) / 256) * 256,
      gzip: Math.ceil((size.gzip * 1.2 + 256) / 128) * 128,
    },
  ]));
  writeFileSync(budgetPath, JSON.stringify(budgets, null, 2) + "\n");
}
const budgets = JSON.parse(readFileSync(budgetPath, "utf8"));
const failures = [];
for (const [name, size] of Object.entries(sizes)) {
  const budget = budgets[name];
  if (!budget) { failures.push(`${name}: no budget`); continue; }
  for (const metric of ["minified", "gzip"])
    if (size[metric] > budget[metric])
      failures.push(`${name}: ${metric} ${size[metric]} > ${budget[metric]} bytes`);
}
for (const name of Object.keys(budgets))
  if (!sizes[name]) failures.push(`${name}: no public export`);

if (reportPath) {
  const rows = Object.entries(sizes).map(([name, size]) => {
    const budget = budgets[name];
    const within = budget && size.minified <= budget.minified && size.gzip <= budget.gzip;
    return `<tr><th scope="row"><code>${name}</code></th><td>${size.minified.toLocaleString()}</td><td>${size.gzip.toLocaleString()}</td><td>${budget?.gzip.toLocaleString() ?? "—"}</td><td>${within ? "Within" : "Over"}</td></tr>`;
  }).join("\n");
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>nf-ui bundle sizes</title>
<style>:root{color-scheme:light dark;font:14px system-ui}body{max-width:960px;margin:auto;padding:2rem;line-height:1.5}a{color:inherit}table{border-collapse:collapse;width:100%}th,td{padding:.6rem;border-bottom:1px solid gray;text-align:right}th:first-child{text-align:left}thead th{position:sticky;top:0;background:Canvas}code{font-size:.9em}</style>
<main><p><a href="./">← nf-ui reference</a></p><h1>Bundle sizes</h1><p>Each row bundles one runtime export from the main entry, minified with esbuild and gzipped. React and React DOM peers are external. Rows include shared code and are not additive. The stylesheet is measured separately. Budgets are tracked in the repository.</p>
<table><thead><tr><th scope="col">Export</th><th scope="col">Minified (bytes)</th><th scope="col">Gzip (bytes)</th><th scope="col">Gzip budget (bytes)</th><th scope="col">Result</th></tr></thead><tbody>${rows}</tbody></table></main></html>\n`;
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, html);
}
console.log(`Measured ${Object.keys(sizes).length - 1} runtime exports and the stylesheet`);
if (failures.length) { console.error(failures.join("\n")); process.exitCode = 1; }
