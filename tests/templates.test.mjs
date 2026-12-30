import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import * as ui from "@noxfabric/ui";
import catalog from "@noxfabric/ui/components.json" with { type: "json" };
import { published } from "./nf-ui-paths.mjs";

const root = (path) => fileURLToPath(new URL("../" + path, import.meta.url));
const read = (path) => JSON.parse(readFileSync(root(path), "utf8"));
const template = "templates/vite-react-starter";

const options = {
  strict: true,
  noEmit: true,
  skipLibCheck: true,
  jsx: ts.JsxEmit.ReactJSX,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  target: ts.ScriptTarget.ES2022,
  lib: ["lib.es2022.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
};
/** Type-checks virtual sources plus any real files, and returns the errors. */
function diagnostics(sources, roots = [], nfUi) {
  const host = ts.createCompilerHost(options);
  const files = new Map(Object.entries(sources));
  const read = host.readFile;
  const exists = host.fileExists;
  host.readFile = (file) => files.get(file) ?? read(file);
  host.fileExists = (file) => files.has(file) || exists(file);
  const program = ts.createProgram(
    [...files.keys(), ...roots],
    { ...options, ...nfUi },
    host,
  );
  return { program, errors: ts.getPreEmitDiagnostics(program), host };
}

test("the template manifest matches the project and its entry points exist", () => {
  const manifest = read(template + "/template.json");
  const pkg = read(template + "/package.json");
  assert.deepEqual(manifest.dependencies, pkg.dependencies);
  assert.match(manifest.dependencies["@noxfabric/ui"], /^\d+\.\d+\.\d+$/);
  assert.deepEqual(manifest.commands, {
    install: "npm ci",
    dev: "npm run dev",
    build: "npm run build",
    preview: "npm run preview",
    typecheck: "npm run typecheck",
  });
  for (const [name, path] of Object.entries(manifest.entryPoints)) {
    assert.ok(existsSync(root(template + "/" + path)), name + " -> " + path);
  }
  for (const entry of ["src/main.tsx", "src/App.tsx", "src/adapter.ts"])
    assert.ok(Object.values(manifest.entryPoints).includes(entry), entry);
  assert.equal(manifest.adapter.module, "src/adapter.ts");
  assert.equal(manifest.adapter.type, "ResourceAdapter");
  assert.ok(manifest.customization.length >= 3);
  for (const step of manifest.customization) assert.equal(typeof step, "string");
  assert.match(manifest.source, /templates\/vite-react-starter$/);
  assert.match(
    readFileSync(root(template + "/.gitignore"), "utf8"),
    /^node_modules\/$/m,
  );
  assert.match(manifest.preview, /^https:\/\//);
});

test("the catalog documents the template boundary with a type-checked example", () => {
  const [entry] = catalog.templates.filter(
    (t) => t.manifest === template + "/template.json",
  );
  assert.ok(entry, "the catalog links the template manifest");
  assert.equal(entry.name, "vite-react-starter");
  assert.equal(entry.boundary, "client");
  assert.equal(entry.dataBoundary, "host-controlled");
  assert.ok(entry.useWhen.length > 0);
  assert.ok(entry.description.length > 0);
  assert.equal(entry.source, template);
  const source =
    "import {" +
    Object.keys(ui).join(",") +
    '} from "@noxfabric/ui";\n' +
    "const exampleViteStarter = " +
    entry.example +
    ";\n";
  const { errors, host } = diagnostics({ "example.tsx": source });
  assert.equal(errors.length, 0, ts.formatDiagnostics(errors, host));
});

test("the template source and typed adapter type-check", () => {
  const files = [
    "src/App.tsx",
    "src/main.tsx",
    "src/adapter.ts",
    "src/fixtures.ts",
    "src/types.ts",
  ].map((path) => root(template + "/" + path));
  const { errors, host } = diagnostics({}, files, published);
  assert.equal(errors.length, 0, ts.formatDiagnostics(errors, host));
});
