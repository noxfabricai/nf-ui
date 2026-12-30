import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import * as ui from "@noxfabric/ui";
import {
  affectedResources,
  configurationDiff,
  dependencyLevels,
  draftValues,
  maskedConfig,
  ruleConflicts,
  validateFields,
} from "@noxfabric/ui/models";
import { yamlCodec } from "@noxfabric/ui/yaml";
import {
  jsonErrorPosition,
  lineAndColumn,
} from "../packages/ui/dist/json-position.js";

const node = (id, ...dependsOn) => ({ id, label: id, dependsOn });

test("drafts keep only opted-in, non-secret fields", () => {
  const fields = [
    { key: "name", label: "Name", persist: true },
    { key: "apiKey", label: "Key", persist: true },
    { key: "pin", label: "PIN", type: "password", persist: true },
    { key: "note", label: "Note" },
  ];
  assert.deepEqual(
    draftValues(fields, { name: "a", apiKey: "b", pin: "c", note: "d" }),
    { name: "a" },
  );
  assert.equal(
    validateFields([{ key: "n", label: "N", type: "number" }], { n: "1" }).n,
    "Invalid value type",
  );
});

test("diffs mask secrets and number both sides across a trimmed match", () => {
  const rows = configurationDiff(
    { a: 1, b: 2, c: 3, token: "old" },
    { a: 1, b: 9, c: 3, token: "new" },
  );
  assert.ok(!JSON.stringify(rows).includes("old"));
  assert.deepEqual(
    rows.filter((r) => r.kind !== "same").map((r) => r.kind),
    ["remove", "add"],
  );
  assert.deepEqual(
    rows.flatMap((r) => r.before ?? []),
    [1, 2, 3, 4, 5, 6],
  );
  assert.deepEqual(
    rows.flatMap((r) => r.after ?? []),
    [1, 2, 3, 4, 5, 6],
  );
  assert.equal(
    maskedConfig({ Password: "x" }),
    '{\n  "Password": "[masked]"\n}',
  );
});

test("large configurations with a local edit stay comparable", () => {
  const before = Object.fromEntries(
    Array.from({ length: 5000 }, (_, i) => ["k" + i, i]),
  );
  const rows = configurationDiff(before, { ...before, k2500: -1 });
  assert.equal(rows.filter((r) => r.kind !== "same").length, 2);
});

test("dependency layout terminates on cycles and disconnected nodes", () => {
  const nodes = [node("a"), node("b", "a", "c"), node("c", "b"), node("d")];
  const levels = dependencyLevels(nodes);
  assert.equal(levels.size, 4);
  assert.equal(levels.get("a"), 0);
  assert.equal(levels.get("d"), 0);
  assert.ok(levels.get("b") > 0);
  assert.deepEqual(affectedResources(nodes, "a").sort(), ["b", "c"]);
  assert.equal(dependencyLevels([node("x", "x", "missing")]).get("x"), 0);
});

test("identical predicates with different actions conflict", () => {
  const rule = (id, action, value = "a") => ({
    id,
    name: id,
    action,
    when: { field: "to", operator: ":", value },
  });
  assert.deepEqual(
    [...ruleConflicts([rule("1", "x"), rule("2", "y"), rule("3", "x", "b")])],
    ["1", "2"],
  );
});

test("a JSON syntax error is found where the text stops being valid", () => {
  for (const [text, line, column] of [
    ["{", 1, 2],
    ['{\n  "a": 1,\n  b: 2\n}', 3, 3],
    ['{\n  "a": 1,\n}', 3, 1],
    ['{\n  "a": 1\n  "b": 2\n}', 3, 3],
    ['{"a": [1, 2}', 1, 12],
    ['{"a": "x\ny"}', 1, 7],
    ['{"a": 01}', 1, 8],
    ["{} x", 1, 4],
    ['{"a": 1\n\n\n', 1, 8],
    ["", 1, 1],
  ]) {
    assert.throws(() => JSON.parse(text));
    assert.deepEqual(
      lineAndColumn(text, jsonErrorPosition(text)),
      { line, column },
      text,
    );
  }
  // Every cut of a valid document is reported at its end.
  const whole = '{"a":[true,null,{"b":-1.5e3}],"c":"\\u00e9\\n"}';
  for (let end = 1; end < whole.length; end++) {
    const at = jsonErrorPosition(whole.slice(0, end));
    assert.ok(at > 0 && at <= end, whole.slice(0, end));
  }
  assert.equal(jsonErrorPosition("[".repeat(100000)), 100000);
});

test("yaml stays optional and reports the source position", () => {
  assert.deepEqual(yamlCodec.parse("a: 1"), { a: 1 });
  assert.throws(() => yamlCodec.parse("a: 1\na: 2"), /line 2/);
  const html = (yaml) =>
    render(
      h(ui.ConfigurationEditor, {
        defaultValue: {},
        fields: [],
        yaml,
        onChange() {},
      }),
    );
  assert.doesNotMatch(html(), />YAML</);
  assert.match(html(yamlCodec), />YAML</);
});

test("field masking covers ordinary fields with sensitive names", async () => {
  const { isSensitiveField } = await import("@noxfabric/ui/models");
  assert.equal(isSensitiveField({ key: "apiKey", label: "API key" }), true);
  assert.equal(isSensitiveField({ key: "name", label: "Name" }), false);
});
