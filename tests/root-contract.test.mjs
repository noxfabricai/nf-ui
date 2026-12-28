import { test } from "node:test";
import assert from "node:assert/strict";
import * as React from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import * as ui from "@noxfabric/ui";
import catalog from "@noxfabric/ui/components.json" with { type: "json" };
import ts from "typescript";

const host =
  'className="host-class" style={{ outlineWidth: 3 }} testId="host-test" id="host-id" aria-describedby="host-note" data-host="yes"';
const { exceptions } = catalog.root;
const components = catalog.components.filter(
  ({ name }) => !(name in exceptions),
);
/** The catalog example, with host attributes after its own props. */
function withHost({ name, example: shown }, extra = "") {
  // UnsavedChangesGuard shows its dialog only while a navigation is pending.
  const example = shown.replace("pending={false}", "pending");
  const file = ts.createSourceFile("e.tsx", example, 99, true, ts.ScriptKind.TSX);
  const node = file.statements[0].expression;
  const tag = node.openingElement ?? node;
  assert.equal(tag.tagName.getText(file), name, name + " example");
  const at = tag.attributes.getEnd();
  return `${example.slice(0, at)} ${extra} ${example.slice(at)}`;
}
function evaluate(source) {
  const { outputText } = ts.transpileModule("return " + source, {
    compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  });
  return new Function("React", ...Object.keys(ui), outputText)(
    React,
    ...Object.values(ui),
  );
}
/** Markup, and any warning from React about a prop that reached the page. */
function markup(element) {
  const warnings = [];
  const { error } = console;
  console.error = (...args) => warnings.push(args.join(" "));
  try {
    return { html: render(element), warnings };
  } finally {
    console.error = error;
  }
}
const tagWith = (html, text) =>
  html.match(/<\w+[^>]*>/g)?.find((tag) => tag.includes(text));

/** Checks one element that has all host attributes and the root part. */
function assertRoot(html, part, name) {
  const root = tagWith(html, 'data-testid="host-test"');
  assert.ok(root, `${name} ignores testId`);
  assert.match(root, /class="[^"]*\bhost-class\b/, `${name} className`);
  assert.match(root, /style="[^"]*outline-width:3px/, `${name} style`);
  assert.match(root, /id="host-id"/, `${name} id`);
  assert.match(root, /aria-describedby="[^"]*\bhost-note\b/, `${name} ARIA`);
  assert.match(root, /data-host="yes"/, `${name} data attributes`);
  assert.ok(root.includes(`data-nf-part="${part}"`), `${name} part ${part}`);
  assert.equal(html.split('data-host="yes"').length, 2, `${name} root only`);
  return root;
}

test("every exported component has the root contract or a listed exception", () => {
  for (const name of Object.keys(ui)) {
    const entry = catalog.components.find((item) => item.name === name);
    assert.ok(entry, `${name} is missing from the catalog`);
    if (name in exceptions) {
      assert.ok(exceptions[name], `${name} needs a reason`);
      assert.equal(entry.styling, undefined, `${name} has no root`);
      continue;
    }
    const { html, warnings } = markup(evaluate(withHost(entry, host)));
    assertRoot(html, entry.styling?.parts[0], name);
    assert.deepEqual(warnings, [], `${name} passes a prop to the page`);
  }
  for (const name in exceptions) assert.ok(name in ui, `${name} is stale`);
});

test("host attributes type-check on every component", () => {
  const filename = "root-contract.tsx";
  const source =
    `import {${Object.keys(ui).join(",")}} from "@noxfabric/ui";\n` +
    components
      .map((entry) => `export const x${entry.name} = ${withHost(entry, host)};`)
      .join("\n");
  const options = {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    jsx: ts.JsxEmit.ReactJSX,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  };
  const compiler = ts.createCompilerHost(options);
  const { readFile } = compiler;
  compiler.readFile = (file) => (file === filename ? source : readFile(file));
  const errors = ts.getPreEmitDiagnostics(
    ts.createProgram([filename], options, compiler),
  );
  assert.equal(errors.length, 0, ts.formatDiagnostics(errors, compiler));
});

test("host attributes leave the semantics and state of the root in place", () => {
  /** Attributes that a host may replace or add to. */
  const open = /^(class|style|id|data-testid|data-host|aria-describedby)$/;
  const attributes = (tag) =>
    Object.fromEntries(
      [...tag.matchAll(/ ([\w-]+)="([^"]*)"/g)]
        .map(([, name, value]) => [name, value])
        .filter(([name]) => !open.test(name)),
    );
  for (const entry of components) {
    const plain = markup(evaluate(withHost(entry, 'data-host="yes"'))).html;
    const full = markup(evaluate(withHost(entry, host))).html;
    const before = attributes(tagWith(plain, 'data-host="yes"'));
    // IDs that point into the component can follow the id of the host.
    for (const name of ["for", "aria-labelledby"]) delete before[name];
    const after = attributes(tagWith(full, 'data-host="yes"'));
    for (const name in before)
      assert.equal(after[name], before[name], `${entry.name} ${name}`);
  }
});

test("a host can rename a root that has a default name", () => {
  for (const entry of components) {
    const plain = tagWith(
      markup(evaluate(withHost(entry, 'data-host="yes"'))).html,
      'data-host="yes"',
    );
    if (!/ aria-label="/.test(plain) || / aria-label=/.test(entry.example))
      continue;
    const { html } = markup(
      evaluate(withHost(entry, 'data-host="yes" aria-label="Host name"')),
    );
    assert.match(
      tagWith(html, 'data-host="yes"'),
      / aria-label="Host name"/,
      entry.name,
    );
  }
});

test("documented parts exist", () => {
  // Shown only when the host passes a footer.
  const optional = new Set(["panel-footer"]);
  for (const entry of components) {
    const { html } = markup(evaluate(withHost(entry)));
    for (const part of entry.styling.parts)
      if (!optional.has(part))
        assert.ok(html.includes(`data-nf-part="${part}"`), entry.name + " " + part);
  }
});

test("roots keep the contract when there is nothing to show", () => {
  const empty = {
    DependencyGraph: "<DependencyGraph resources={[]} />",
    DiffViewer:
      "<DiffViewer before={Array.from({length:2500},(_, i)=>i)} after={Array.from({length:2500},(_, i)=>-i-1)} />",
    JSONInspector: "<JSONInspector value={{get a(){throw Error()}}} />",
    OperationsCenter: "<OperationsCenter ids={[]} subscribe={()=>()=>{}} />",
    PermissionsMatrix: "<PermissionsMatrix resources={[]} actions={[]} />",
    ResourceWizard:
      "<ResourceWizard steps={[]} estimate={()=>null} onCreate={async()=>{}} />",
    ServiceTopology: "<ServiceTopology services={[]} edges={[]} />",
    TraceWaterfall: "<TraceWaterfall spans={[]} />",
    ChartPanel:
      '<ChartPanel title="None" series={[]} range={{start:0,end:1,zone:"UTC"}} />',
  };
  for (const [name, example] of Object.entries(empty)) {
    const { styling } = catalog.components.find((item) => item.name === name);
    const { html } = markup(evaluate(withHost({ name, example }, host)));
    assertRoot(html, styling.parts[0], name + " without data");
  }
});
