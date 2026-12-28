import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import * as ui from "@noxfabric/ui";
import catalog from "@noxfabric/ui/components.json" with { type: "json" };

const names = [
  "cloud-console-dashboard",
  "collection-explorer",
  "message-inspector",
  "observability-workspace",
  "deployment-console",
  "topology-explorer",
  "provisioning-wizard",
  "identity-access-console",
  "billing-usage-portal",
];
const root = (path) =>
  fileURLToPath(new URL("../templates/" + path, import.meta.url));
const text = (path) => readFileSync(root(path), "utf8");
const read = (path) => JSON.parse(text(path));
const filesIn = (folder) =>
  readdirSync(root(folder), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.parentPath + "/" + entry.name);
const sourcesOf = (name) =>
  filesIn(name + "/src").filter((file) => /\.tsx?$/.test(file));

const options = {
  strict: true,
  noEmit: true,
  skipLibCheck: true,
  noUnusedParameters: true,
  verbatimModuleSyntax: true,
  jsx: ts.JsxEmit.ReactJSX,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  target: ts.ScriptTarget.ES2022,
  lib: ["lib.es2022.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
  types: ["vite/client"],
  // The nf-ui of this checkout, also when a template has its own node_modules.
  paths: Object.fromEntries(
    ["@noxfabric/ui", "@noxfabric/ui/models"].map((name) => [
      name,
      [fileURLToPath(import.meta.resolve(name)).replace(/\.js$/, ".d.ts")],
    ]),
  ),
};
/** Type-checks real files plus one virtual module, and returns the errors. */
function check(roots, source) {
  const host = ts.createCompilerHost(options);
  const { readFile, fileExists } = host;
  if (source) {
    host.readFile = (file) =>
      file === "example.tsx" ? source : readFile(file);
    host.fileExists = (file) => file === "example.tsx" || fileExists(file);
    roots = [...roots, "example.tsx"];
  }
  const program = ts.createProgram(
    roots,
    // The example imports every component and uses a few.
    { ...options, noUnusedLocals: !source },
    host,
  );
  return ts.formatDiagnostics(ts.getPreEmitDiagnostics(program), host);
}

for (const name of names) {
  test(`${name}: the manifest matches the project`, () => {
    const manifest = read(name + "/template.json");
    const pkg = read(name + "/package.json");
    assert.equal(manifest.name, pkg.name);
    assert.deepEqual(manifest.dependencies, pkg.dependencies);
    assert.match(pkg.dependencies["@noxfabric/ui"], /^\d+\.\d+\.\d+$/);
    assert.equal(manifest.commands.install, "npm ci");
    for (const command of ["dev", "build", "preview", "typecheck"]) {
      assert.equal(manifest.commands[command], "npm run " + command);
      assert.ok(pkg.scripts[command], command);
    }
    for (const [entry, path] of Object.entries(manifest.entryPoints))
      assert.ok(existsSync(root(name + "/" + path)), entry + " -> " + path);
    const adapter = text(name + "/" + manifest.adapter.module);
    assert.match(
      adapter,
      new RegExp(`export type ${manifest.adapter.type}(<T>)? = {`),
    );
    for (const method of manifest.adapter.methods)
      assert.ok(adapter.includes(`  ${method.split("(")[0]}(`), method);
    assert.ok(manifest.customization.length >= 3);
    assert.ok(manifest.source.endsWith("/templates/" + name));
    assert.ok(manifest.preview.endsWith("/templates/" + name + "/"));
    assert.ok(text(name + "/.gitignore").includes("node_modules/"));
    const readme = text(name + "/README.md");
    for (const link of [manifest.preview, manifest.source])
      assert.ok(readme.includes(link), link);
  });

  test(`${name}: the catalog documents it with a type-checked example`, () => {
    const entry = catalog.templates.find((t) => t.name === name);
    const manifest = read(name + "/template.json");
    assert.equal(entry.source, "templates/" + name);
    assert.equal(entry.manifest, `templates/${name}/template.json`);
    assert.equal(entry.preview, manifest.preview);
    assert.equal(entry.boundary, "client");
    assert.equal(entry.dataBoundary, "host-controlled");
    assert.ok(entry.description.includes(manifest.adapter.type));
    // The adapter is typed too, so an example of a host has to match it.
    const source = `
      import { ${Object.keys(ui).join(", ")} } from "@noxfabric/ui";
      import { App } from ${JSON.stringify(root(name + "/src/App"))};
      import type { ${manifest.adapter.type} } from ${JSON.stringify(root(name + "/src/adapter"))};
      declare const adapter: ${manifest.adapter.type}${name === "collection-explorer" ? "<any>" : ""};
      export const host = <App createAdapter={() => adapter} />;
      export const example = ${entry.example};
    `.replace(/^\s+/gm, "");
    assert.equal(check([], source), "");
  });

  test(`${name}: it works with the components in this checkout`, () => {
    assert.equal(check(sourcesOf(name)), "");
  });

  test(`${name}: it uses public exports and imports the styles once`, () => {
    const imports = sourcesOf(name).flatMap((file) =>
      [
        ...readFileSync(file, "utf8").matchAll(/["'](@noxfabric\/[^"']+)["']/g),
      ].map((match) => match[1]),
    );
    for (const specifier of imports)
      assert.ok(
        [
          "@noxfabric/ui",
          "@noxfabric/ui/models",
          "@noxfabric/ui/styles.css",
        ].includes(specifier),
        specifier,
      );
    assert.equal(
      imports.filter((specifier) => specifier.endsWith(".css")).length,
      1,
    );
  });
}

test("the templates share one shell and one project setup", () => {
  const [first, ...others] = names;
  const shared = [
    ...filesIn(first + "/src/shell").map((file) =>
      file.slice(root(first).length + 1),
    ),
    ".gitignore",
    "tsconfig.json",
    "vite.config.ts",
    "src/global.css",
    "src/main.tsx",
  ];
  for (const name of others) {
    assert.equal(
      filesIn(name + "/src/shell").length,
      filesIn(first + "/src/shell").length,
    );
    for (const path of shared)
      assert.equal(text(name + "/" + path), text(first + "/" + path), path);
  }
});
