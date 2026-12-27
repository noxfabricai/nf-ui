import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import catalog from "@noxfabric/ui/components.json" with { type: "json" };
const pkg = JSON.parse(readFileSync("../../packages/ui/package.json"));
const css = readFileSync(
  new URL(import.meta.resolve("@noxfabric/ui/styles.css")),
  "utf8",
);
const [light, dark, compact] = css
  .split("}")
  .map((part) =>
    Object.fromEntries(
      [...part.matchAll(/(--nf-[\w-]+):\s*([^;]+);/g)].map(([, key, v]) => [
        key,
        v,
      ]),
    ),
  );
const typography = {
  ui: "Instrument Sans Variable",
  code: "Commit Mono",
  sizes: { heading: 32, metric: 24, body: 14, button: 13, status: 12 },
};
const tokens = { light, dark: { ...light, ...dark }, compact, typography };
const base = "https://noxfabricai.github.io/nf-ui/";
const catalogData = {
  ...catalog,
  version: pkg.version,
  tokens: base + "tokens.json",
  components: catalog.components.map((c) => ({
    ...c,
    url: base + "#" + c.name,
    propsType: c.name + "Props",
  })),
};
const out = "docs/public/";
mkdirSync(out, { recursive: true });
for (const [file, data] of Object.entries({
  "components.json": catalogData,
  "tokens.json": tokens,
})) {
  writeFileSync(out + file, JSON.stringify(data, null, 2) + "\n");
}
const links = [
  "# nf-ui " + pkg.version,
  "",
  "> React components for infrastructure software. Install @noxfabric/ui from npm. Use @noxfabric/ui-sdk for the offline catalog.",
  "",
  "## Reference",
  "",
  ...["components.json", "tokens.json", "llms-full.txt"].map(
    (f) => "- [" + f + "](" + base + f + ")",
  ),
  "- [Instructions](https://github.com/noxfabricai/nf-ui/blob/main/AGENTS.md)",
  "- [Interactive console](" + base + "console/)",
  "",
  "## Collection and observability models",
  "",
  catalog.models.import + " — " + catalog.models.exports.join(", "),
  "",
  "## Components",
  "",
  ...catalogData.components.map(
    (c) => "- [" + c.name + "](" + c.url + "): " + c.useWhen,
  ),
].join("\n");
writeFileSync(out + "llms.txt", links + "\n");
const types = [
  "primitives",
  "copy-button",
  "models",
  "table",
  "filter",
  "resources",
  "workspace",
  "observability",
  "time-range",
  "metrics",
  "payload",
  "delivery",
  "traces",
  "lifecycle-models",
  "identity",
  "page-outline",
  "governance-models",
  "approvals",
  "policy",
  "network-audit",
  "credentials",
  "provisioning",
  "configuration",
  "changes",
  "graph",
  "rules",
  "yaml",
]
  .map((name) =>
    readFileSync("../../packages/ui/dist/" + name + ".d.ts", "utf8"),
  )
  .join("\n");
writeFileSync(
  out + "llms-full.txt",
  [
    links,
    readFileSync("../../README.md", "utf8"),
    "## Component contracts",
    JSON.stringify(catalogData, null, 2),
    "## Type declarations",
    types,
    "## Tokens",
    JSON.stringify(tokens, null, 2),
  ].join("\n\n"),
);
writeFileSync(
  "docs/generated.json",
  JSON.stringify({ tokens, catalog: catalogData }),
);
for (const [family, file] of [
  ["instrument-sans", "@fontsource-variable/instrument-sans"],
  ["commit-mono", "@fontsource/commit-mono"],
]) {
  writeFileSync(
    out + family + "-LICENSE.txt",
    readFileSync("../../node_modules/" + file + "/LICENSE"),
  );
}
