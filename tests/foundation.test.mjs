import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { readFileSync } from "node:fs";
import * as ui from "@noxfabric/ui";
import manifest from "@noxfabric/ui/components.json" with { type: "json" };
import ts from "typescript";

test("manifest covers all runtime exports and examples type-check", () => {
  assert.deepEqual(
    manifest.components.map((c) => c.name).sort(),
    Object.keys(ui).sort(),
  );
  const filename = "examples.tsx";
  const source =
    "import {" +
    Object.keys(ui).join(",") +
    '} from "@noxfabric/ui";\n' +
    manifest.components
      .map((c) => "const example" + c.name + " = " + c.example + ";")
      .join("\n");
  const options = {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    jsx: ts.JsxEmit.ReactJSX,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  };
  const host = ts.createCompilerHost(options);
  const read = host.readFile;
  host.readFile = (file) => (file === filename ? source : read(file));
  const program = ts.createProgram([filename], options, host);
  const errors = ts.getPreEmitDiagnostics(program);
  assert.equal(errors.length, 0, ts.formatDiagnostics(errors, host));
});
test("theme and status render without browser globals", () => {
  const html = render(
    h(
      ui.Theme,
      { theme: "dark", density: "compact" },
      h(ui.StatusIndicator, { status: "danger" }, "Failed"),
    ),
  );
  assert.match(html, /data-theme="dark"/);
  assert.match(html, /data-density="compact"/);
  assert.match(html, /data-status="danger"/);
  assert.match(html, /Failed/);
});
test("busy actions disable native buttons and avoid implicit submit", () => {
  const html = render(
    h(ui.Button, { isLoading: true, "aria-label": "Export" }),
  );
  for (const value of [
    "disabled",
    'aria-busy="true"',
    'aria-label="Export"',
    'type="button"',
  ])
    assert.ok(html.includes(value));
});
test("icons are decorative and icon-only buttons are marked for square sizing", () => {
  const icon = h("svg", { id: "glyph" });
  const labelled = render(h(ui.Button, { icon, size: "small" }, "Refresh"));
  assert.match(labelled, /aria-hidden="true" class="nf-icon"><svg id="glyph"/);
  assert.match(labelled, /data-size="small"/);
  assert.doesNotMatch(labelled, /data-icon-only/);
  assert.match(
    render(h(ui.Button, { icon, "aria-label": "Refresh" })),
    /data-icon-only="true"/,
  );
  const copy = render(
    h(ui.CopyButton, { text: "abc", label: "Copy ID", iconOnly: true }),
  );
  assert.match(copy, /data-icon-only="true"/);
  assert.match(copy, /nf-visually-hidden">Copy ID</);
  assert.match(
    copy,
    /<\/button><span class="nf-visually-hidden" role="status"><\/span>$/,
  );
  const busy = render(h(ui.Button, { icon, isLoading: true }, "Refresh"));
  assert.doesNotMatch(busy, /glyph/);
  assert.match(busy, /nf-spinner/);
});
test("status markers never replace the text label", () => {
  const status = (props) =>
    render(h(ui.StatusIndicator, { status: "success", ...props }, "Active"));
  assert.match(status(), /nf-dot/);
  assert.doesNotMatch(status({ marker: "none" }), /nf-dot/);
  assert.match(status({ icon: "+" }), /class="nf-icon">\+</);
  assert.doesNotMatch(status({ icon: "+" }), /nf-dot/);
  for (const props of [{}, { marker: "none" }, { icon: "+" }])
    assert.match(status(props), /Active/);
});
test("metrics distinguish loading, empty and zero", () => {
  const metric = (props) =>
    render(h(ui.Metric, { label: "Bounced", ...props }));
  assert.match(metric({ value: 0 }), /<strong>0<\/strong>/);
  for (const value of [undefined, null, ""])
    assert.match(metric({ value }), /No data/);
  assert.match(metric({ emptyLabel: "Not measured" }), /Not measured/);
  const loading = metric({ value: "12", detail: "4%", isLoading: true });
  assert.match(loading, /aria-busy="true"/);
  assert.match(loading, /Loading/);
  assert.doesNotMatch(loading, /12|4%|No data/);
});
test("interactive modules retain client boundaries", () => {
  const js = (name) =>
    readFileSync(
      new URL("../packages/ui/dist/" + name + ".js", import.meta.url),
      "utf8",
    );
  for (const module of [
    "copy-button",
    "forms",
    "dialog",
    "tabs",
    "toast",
    "resources",
    "table",
    "filter",
    "workspace",
    "time-range",
    "metrics",
    "payload",
    "delivery",
    "traces",
    "provisioning",
    "configuration",
    "changes",
    "graph",
    "rules",
    "identity",
    "approvals",
    "credentials",
    "network-audit",
    "policy",
    "page-outline",
    "announcements",
    "session",
    "dashboard",
    "notifications",
    "help",
    "inbox",
    "inbox-parts",
    "inbox-reader",
    "shortcuts",
    "locale",
  ])
    assert.match(js(module), /^["']use client["']/);
  assert.doesNotMatch(
    ["index", "primitives", "layout", "links", "cells", "messages", "catalog"]
      .map(js)
      .join(),
    /use client/,
  );
  assert.match(render(h(ui.CopyButton, { text: "abc" })), /Copy/);
});
