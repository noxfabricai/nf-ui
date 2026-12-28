import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import catalog from "../packages/ui/components.json" with { type: "json" };
import {
  buildRegistry,
  closure,
  itemName,
  localImports,
} from "../packages/registry.mjs";

const source = (name) =>
  readFileSync(new URL("../packages/ui/src/" + name, import.meta.url), "utf8");
const base = "https://example.com/r/";
const items = buildRegistry(base);
const byName = new Map(items.map((item) => [item.name, item]));

test("every component in the catalog has a registry item", () => {
  assert.equal(byName.size, items.length);
  for (const { name, useWhen } of catalog.components) {
    const item = byName.get(itemName(name));
    assert(item, name);
    assert.equal(item.title, name);
    assert.equal(item.description, useWhen);
  }
  assert.equal(itemName("JSONInspector"), "json-inspector");
  assert.equal(itemName("ApiKeyManager"), "api-key-manager");
});
test("items hold the current source and stylesheet", () => {
  for (const { files } of items)
    for (const { path, content } of files) {
      const name = path.replace("nf-ui/", "");
      if (name === "LICENSE") continue;
      assert.equal(content, localImports(source(name)), path);
    }
});
test("an item and the foundation resolve every import", () => {
  const foundation = byName.get("foundation").files.map((file) => file.path);
  for (const item of items) {
    const names = new Set([...foundation, ...item.files.map((f) => f.path)]);
    for (const { path, content } of item.files) {
      for (const [, next] of content.matchAll(/from\s+"\.\/([^"]+)"/g))
        assert(
          names.has(`nf-ui/${next}.ts`) || names.has(`nf-ui/${next}.tsx`),
          `${item.name}: ${path} imports ${next}`,
        );
      for (const [, name] of content.matchAll(/from\s+"([^."][^"]*)"/g))
        assert(
          name === "react" ||
            item.dependencies.some((d) => d.startsWith(name + "@")),
          `${item.name} does not declare ${name}`,
        );
    }
    if (item.name !== "foundation")
      assert.deepEqual(item.registryDependencies, [base + "foundation.json"]);
  }
});
test("theme variables point to tokens in the stylesheet", () => {
  const css = source("styles.css");
  const variables = Object.values(byName.get("foundation").cssVars.theme);
  assert(variables.length > 30);
  for (const value of variables)
    assert(css.includes(value.slice(4, -1) + ":"), value);
});
test("one component does not bring the whole library", () => {
  assert(!closure("table").includes("models"));
  assert(byName.get("data-table").files.length <= 8);
  assert.deepEqual(byName.get("button").files, []);
  assert(!existsSync(new URL("../packages/ui/dist/registry.js", import.meta.url)));
});
