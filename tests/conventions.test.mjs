import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as ui from "@noxfabric/ui";
import { messages } from "@noxfabric/ui/messages";
import * as models from "@noxfabric/ui/models";
import ts from "typescript";
import { findUnusedMessages } from "./message-usage.mjs";

/** Released types with one word. They stay. Do not add to this list. */
const olderTypes =
  "Aggregation Breadcrumb Column Command Condition Fields Filter Granularity Group Invoice Job Resource Revision Rule Sample Scope Shortcut".split(
    " ",
  );
/** Names for ideas that have another name. */
const replaced = {
  active: "current",
  busy: "isBusy",
  getHref: "pageHref",
  isDisabled: "disabled",
  isOpen: "open",
  loading: "isLoading",
};

const root = fileURLToPath(new URL("../packages/ui/", import.meta.url));
const entries = ["index", "models", "messages", "yaml"].map((name) => `${root}dist/${name}.d.ts`);
const program = ts.createProgram(entries, {
  strict: true,
  noEmit: true,
  skipLibCheck: true,
  jsx: ts.JsxEmit.ReactJSX,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
});
const checker = program.getTypeChecker();
const isOurs = (symbol) =>
  symbol.declarations?.some((node) =>
    node.getSourceFile().fileName.startsWith(`${root}dist/`),
  );
const exportsOf = (paths) =>
  new Map(
    paths.flatMap((path) =>
      checker
        .getExportsOfModule(
          checker.getSymbolAtLocation(program.getSourceFile(path)),
        )
        .map((symbol) => [
          symbol.name,
          symbol.flags & ts.SymbolFlags.Alias
            ? checker.getAliasedSymbol(symbol)
            : symbol,
        ]),
    ),
  );
const exported = exportsOf(entries.slice(0, 2));

/** The props that nf-ui declares, as [name, type], without the native ones. */
function propsOf(component) {
  const [signature] = checker
    .getTypeOfSymbol(exported.get(component))
    .getCallSignatures();
  if (!signature?.parameters.length) return [];
  const type = checker.getTypeOfSymbol(signature.parameters[0]);
  const found = new Map();
  for (const variant of type.isUnion() ? type.types : [type])
    for (const prop of checker.getPropertiesOfType(variant))
      if (isOurs(prop))
        found.set(
          prop.name,
          checker.getNonNullableType(checker.getTypeOfSymbol(prop)),
        );
  return [...found];
}
/** Whether every call of a function type returns nothing, now or later. */
function returnsNothing(type) {
  const signatures = type.getCallSignatures();
  const isNothing = (result) =>
    result.isUnion()
      ? result.types.every(isNothing)
      : !!(result.flags & (ts.TypeFlags.Void | ts.TypeFlags.Undefined)) ||
        (result.symbol?.name === "Promise" &&
          checker.getTypeArguments(result).every(isNothing));
  return (
    signatures.length > 0 &&
    signatures.every((signature) => isNothing(signature.getReturnType()))
  );
}

test("props use one name for each idea", () => {
  const found = [];
  let checked = 0;
  for (const component of Object.keys(ui)) {
    const props = propsOf(component);
    const names = new Set(props.map(([name]) => name));
    for (const [name, type] of props) {
      checked++;
      // initialFocusRef and similar names point to an element, not a value.
      const changed = name.match(/^on([A-Z])(\w*)$/);
      if (
        name in replaced ||
        (/^initial/.test(name) && !name.endsWith("Ref")) ||
        (name === "selected" && checker.isArrayType(type)) ||
        (changed && names.has(changed[1].toLowerCase() + changed[2])) ||
        (!changed && returnsNothing(type))
      )
        found.push(`${component}.${name}`);
    }
  }
  assert.ok(checked > 500, "the props are found");
  assert.deepEqual(found, []);
});

test("string options are in lower case with hyphens", () => {
  const found = new Set();
  for (const [name, symbol] of exported)
    for (const declaration of symbol.declarations ?? [])
      (function visit(node) {
        // Pick, Omit and MessageOverrides take names, not options.
        if (ts.isTypeReferenceNode(node) || ts.isIndexedAccessTypeNode(node))
          return;
        if (ts.isLiteralTypeNode(node) && ts.isStringLiteral(node.literal)) {
          const { text } = node.literal;
          // Operators and joins are words of the filter language.
          if (!/^([a-z0-9]+(-[a-z0-9]+)*|AND|OR|\W+)$/.test(text))
            found.add(`${name} ${text}`);
        }
        ts.forEachChild(node, visit);
      })(declaration);
  assert.deepEqual([...found], []);
});

test("exported types have clear names", () => {
  for (const name of Object.keys(ui))
    assert.ok(exported.has(`${name}Props`), `${name}Props is not exported`);
  const short = [...exported]
    .filter(([, symbol]) => !(symbol.flags & ts.SymbolFlags.Value))
    .map(([name]) => name)
    .filter((name) => /^[A-Z][a-z]+$/.test(name));
  assert.deepEqual(short.sort(), olderTypes);
});

test("the types of public props are exported", () => {
  const importable = new Set(exportsOf(entries).values());
  const found = new Set();
  function visit(owner, node) {
    if (ts.isTypeReferenceNode(node)) {
      let symbol = checker.getSymbolAtLocation(node.typeName);
      if (symbol.flags & ts.SymbolFlags.Alias)
        symbol = checker.getAliasedSymbol(symbol);
      const isParameter = symbol.flags & ts.SymbolFlags.TypeParameter;
      if (isOurs(symbol) && !isParameter && !importable.has(symbol))
        found.add(`${owner}: ${symbol.name}`);
    }
    ts.forEachChild(node, (child) => visit(owner, child));
  }
  const check = (owner, symbol) => {
    if (isOurs(symbol))
      for (const { type } of symbol.declarations) if (type) visit(owner, type);
  };
  for (const [name, symbol] of exported) {
    // The fields of an exported type, also those from types that it extends.
    const type = checker.getDeclaredTypeOfSymbol(symbol);
    for (const variant of type.isUnion() ? type.types : [type])
      for (const field of checker.getPropertiesOfType(variant))
        check(`${name}.${field.name}`, field);
  }
  assert.deepEqual([...found].sort(), []);
});

test("message keys are in camelCase", () => {
  for (const [component, texts] of Object.entries(messages))
    for (const key of Object.keys(texts))
      assert.match(key, /^[a-z][a-zA-Z0-9]*$/, component);
});

test("every message key is in use", () => {
  assert.deepEqual(findUnusedMessages(), []);
});

test("the package README explains every function of the models", () => {
  const readme = readFileSync(`${root}README.md`, "utf8");
  const [section] = readme.split("## Functions without React\n")[1].split("\n## ");
  const documented = [...section.matchAll(/`(\w+)\(/g)].map(([, name]) => name);
  assert.deepEqual(documented.sort(), Object.keys(models).sort());
});

test("source files follow the naming and coding rules", () => {
  const { dependencies = {} } = JSON.parse(
    readFileSync(`${root}package.json`, "utf8"),
  );
  assert.deepEqual(dependencies, {}, "runtime dependencies");
  const forbidden = new Map([
    [ts.SyntaxKind.InterfaceDeclaration, "interface"],
    [ts.SyntaxKind.EnumDeclaration, "enum"],
    [ts.SyntaxKind.AnyKeyword, "any"],
    [ts.SyntaxKind.ExportAssignment, "default export"],
    [ts.SyntaxKind.DefaultKeyword, "default export"],
  ]);
  for (const name of readdirSync(`${root}src`)) {
    assert.match(name, /^[a-z0-9]+(-[a-z0-9]+)*\.(tsx?|css)$/);
    if (name.endsWith(".css")) continue;
    const file = ts.createSourceFile(
      name,
      readFileSync(`${root}src/${name}`, "utf8"),
      ts.ScriptTarget.Latest,
      true,
    );
    (function visit(node) {
      const { line } = file.getLineAndCharacterOfPosition(node.getStart());
      assert.ok(
        !forbidden.has(node.kind),
        `${name}:${line + 1} uses ${forbidden.get(node.kind)}`,
      );
      ts.forEachChild(node, visit);
    })(file);
  }
});
