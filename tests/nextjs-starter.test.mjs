import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import * as ui from "@noxfabric/ui";
import catalog from "@noxfabric/ui/components.json" with { type: "json" };
import { published } from "./nf-ui-paths.mjs";

const template = "templates/nextjs-app-router-starter";
const root = (path) =>
  fileURLToPath(new URL(`../${template}/${path}`, import.meta.url));
const read = (path) => JSON.parse(readFileSync(root(path), "utf8"));

const options = {
  strict: true,
  noEmit: true,
  skipLibCheck: true,
  noImplicitOverride: true,
  esModuleInterop: true,
  resolveJsonModule: true,
  jsx: ts.JsxEmit.ReactJSX,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  target: ts.ScriptTarget.ES2022,
  lib: ["lib.es2022.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
  types: ["node"],
};
/** Type-checks real files plus one virtual module, and returns the errors. */
function check(roots, source, nfUi) {
  const host = ts.createCompilerHost(options);
  const { readFile, fileExists } = host;
  if (source) {
    host.readFile = (file) => (file === "example.tsx" ? source : readFile(file));
    host.fileExists = (file) => file === "example.tsx" || fileExists(file);
    roots = [...roots, "example.tsx"];
  }
  const program = ts.createProgram(roots, { ...options, ...nfUi }, host);
  return ts.formatDiagnostics(ts.getPreEmitDiagnostics(program), host);
}
const sources = ["app", "components", "lib"].flatMap((folder) =>
  readdirSync(root(folder), { recursive: true })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => root(folder + "/" + file)),
);

test("the Next.js template manifest matches the project", () => {
  const manifest = read("template.json");
  const pkg = read("package.json");
  assert.deepEqual(manifest.dependencies, pkg.dependencies);
  for (const name of ["@noxfabric/ui", "next", "react", "react-dom"])
    assert.match(pkg.dependencies[name], /^\d+\.\d+\.\d+$/, name);
  for (const [name, command] of Object.entries(manifest.commands))
    if (name !== "install") assert.ok(pkg.scripts[name], command);
  for (const [name, path] of Object.entries(manifest.entryPoints))
    assert.ok(existsSync(root(path)), name + " -> " + path);
  assert.ok(existsSync(root(manifest.adapter.module)));
  assert.ok(manifest.customization.length >= 3);
  assert.ok(manifest.source.endsWith(template));
  assert.ok(manifest.preview.endsWith(template));
  const ignored = readFileSync(root(".gitignore"), "utf8").split("\n");
  for (const path of ["node_modules/", ".next/", "*.local"])
    assert.ok(ignored.includes(path), path);
});

test("the catalog documents the Next.js template with a type-checked example", () => {
  const entry = catalog.templates.find((t) => t.source === template);
  assert.equal(entry.manifest, template + "/template.json");
  assert.equal(entry.boundary, "universal");
  assert.equal(entry.dataBoundary, "host-controlled");
  assert.equal(entry.preview, read("template.json").preview);
  const names = Object.keys(ui).join(",");
  assert.equal(
    check(
      [],
      `import {${names}} from "@noxfabric/ui";\nexport const example = ${entry.example};\n`,
    ),
    "",
  );
});

test("the Next.js template works with the published nf-ui", () => {
  assert.equal(
    check(
      [...sources, root("proxy.ts"), root("next.config.ts")],
      undefined,
      published,
    ),
    "",
  );
});

test("the template uses public exports and imports the styles once", () => {
  const imports = sources.flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(/["'](@noxfabric\/[^"']+)["']/g)].map(
      (match) => match[1],
    ),
  );
  assert.deepEqual([...new Set(imports)].sort(), [
    "@noxfabric/ui",
    "@noxfabric/ui/styles.css",
  ]);
  assert.equal(imports.filter((name) => name.endsWith(".css")).length, 1);
});
