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
test("interactive modules retain client boundaries", () => {
  const js = (name) =>
    readFileSync(
      new URL("../packages/ui/dist/" + name + ".js", import.meta.url),
      "utf8",
    );
  for (const module of [
    "copy-button",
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
  ])
    assert.match(js(module), /^["']use client["']/);
  assert.doesNotMatch(js("index") + js("primitives"), /use client/);
  assert.match(render(h(ui.CopyButton, { text: "abc" })), /Copy/);
});
