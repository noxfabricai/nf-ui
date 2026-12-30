import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import catalog from "@noxfabric/ui/components.json" with { type: "json" };
import { measure } from "../../../packages/bundle-sizes.mjs";
import { site as base, writeRegistry } from "../../../packages/registry.mjs";
import { tokens as defaults } from "../../../packages/theme-tokens.mjs";
const pkg = JSON.parse(readFileSync("../../packages/ui/package.json"));
const typography = {
  ui: "Instrument Sans Variable",
  code: "Commit Mono",
  sizes: { heading: 32, metric: 24, body: 14, button: 13, status: 12 },
};
const tokens = { ...defaults, typography };
const reference = base + "reference.html";
const catalogData = {
  ...catalog,
  version: pkg.version,
  tokens: base + "tokens.json",
  components: catalog.components.map((c) => ({
    ...c,
    url: reference + "#" + c.name,
    propsType: c.name + "Props",
  })),
};
const out = "docs/public/";
mkdirSync(out, { recursive: true });
cpSync("docs/static", out, { recursive: true });
for (const [file, data] of Object.entries({
  "components.json": catalogData,
  "tokens.json": tokens,
})) {
  writeFileSync(out + file, JSON.stringify(data, null, 2) + "\n");
}
writeRegistry(out + "r");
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
  "- [Component reference](" + reference + ")",
  "- [Instructions](https://github.com/noxfabricai/nf-ui/blob/main/AGENTS.md)",
  "- [Interactive console](" + base + "console/)",
  "- [shadcn registry](" + base + "r/registry.json): " + base + "r/{name}.json",
  "",
  "## Collection and observability models",
  "",
  catalog.models.import + " — " + catalog.models.exports.join(", "),
  "",
  "## Localization",
  "",
  catalog.localization.import + " — " + catalog.localization.exports.join(", "),
  "",
  "## Components",
  "",
  ...catalogData.components.map(
    (c) => "- [" + c.name + "](" + c.url + "): " + c.useWhen,
  ),
].join("\n");
writeFileSync(out + "llms.txt", links + "\n");
const types = [
  "format-message",
  "model-messages",
  "catalog",
  "messages",
  "value-format",
  "locale",
  "primitives",
  "links",
  "cells",
  "copy-button",
  "forms",
  "layout",
  "dialog",
  "tabs",
  "toast",
  "collection-models",
  "models",
  "table",
  "filter",
  "resources",
  "workspace",
  "observability",
  "usage-models",
  "announcement-models",
  "announcements",
  "notification-models",
  "notifications",
  "inbox-models",
  "inbox",
  "help-models",
  "help",
  "shortcut-models",
  "shortcuts",
  "session-models",
  "session",
  "dashboard-models",
  "dashboard",
  "cost-models",
  "time-range",
  "chart-marks",
  "metrics",
  "usage",
  "costs",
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
  JSON.stringify({ tokens, catalog: catalogData, sizes: await measure() }),
);
// The landing page needs little of the catalog, so it gets its own small file.
const names = (category) =>
  catalog.components.filter((c) => c.category === category).map((c) => c.name);
const collections = [
  "DataTable",
  "FilterBuilder",
  "SavedViews",
  "ResourceTree",
  "ResourcePicker",
  "ComparisonTable",
  "BulkActionBar",
  "CommandPalette",
];
const newest = ["Inbox", "DashboardBuilder", "NotificationCenter"];
const unknown = [...collections, ...newest].filter(
  (name) => !catalog.components.some((c) => c.name === name),
);
if (unknown.length) throw Error("Not in the catalog: " + unknown.join(", "));
writeFileSync(
  "docs/landing/site.json",
  JSON.stringify({
    version: pkg.version,
    components: catalog.components.length,
    groups: {
      Observability: names("Observability"),
      Collections: collections,
      Lifecycle: names("Lifecycle"),
      Identity: names("Identity"),
      Billing: names("Billing"),
      Newest: newest,
    },
  }),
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
