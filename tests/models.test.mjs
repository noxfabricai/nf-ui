import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseFilter,
  matchFilter,
  encodeView,
  decodeView,
} from "@noxfabric/ui/models";
import { formatFilter } from "../packages/ui/dist/collection-models.js";
const fields = { region: "text", count: "number", active: "boolean" };
test("operators, quoting, grouping and AND precedence survive round trips", () => {
  const tree = parseFilter(
    'region:"New York" OR (active=true AND count>=10)',
    fields,
  );
  assert.deepEqual(parseFilter(formatFilter(tree), fields), tree);
  assert.equal(
    matchFilter(tree, { region: "New York", active: false, count: 0 }, fields),
    true,
  );
  assert.equal(
    matchFilter(tree, { region: "East", active: true, count: 9 }, fields),
    false,
  );
  assert.equal(
    matchFilter(tree, { region: "East", active: true, count: 11 }, fields),
    true,
  );
  for (const value of [
    "AND",
    'a "quoted" value',
    "(region:x)",
    "a:b",
    "a\\b",
  ]) {
    const query = "region=" + JSON.stringify(value);
    assert.equal(
      matchFilter(parseFilter(query, fields), { region: value }, fields),
      true,
    );
  }
});
test("invalid filters identify the error position", () => {
  for (const q of [
    "(region:x",
    "region:",
    'region:"East',
    "unknown:0",
    "active=1",
    "region>4",
    "count>=NaN",
    "x AND",
    "()",
    "x OR OR y",
    "a)",
  ])
    assert.throws(() => parseFilter(q, fields), /character/, q);
});
test("view URL codec tolerates older links, malformed columns and unavailable fields", () => {
  const initial = {
    query: "",
    columns: ["a", "b"],
    page: 1,
    ascending: false,
    sort: "a",
    range: "24",
  };
  const view = {
    ...initial,
    query: 'a:"East & West"',
    columns: ["b"],
    page: 4,
    sort: "b",
    ascending: true,
  };
  assert.deepEqual(decodeView(encodeView(view), initial), view);
  assert.deepEqual(
    decodeView("?columns=bad&sort=unavailable&page=-4", initial),
    initial,
  );
  assert.deepEqual(decodeView("?v=42&page=2", initial), initial);
  assert.deepEqual(
    decodeView('?columns=["b","removed","b"]', initial).columns,
    ["b"],
  );
});
test("model metadata matches the public subpath", async () => {
  const { default: catalog } = await import("@noxfabric/ui/components.json", {
    with: { type: "json" },
  });
  assert.deepEqual(
    Object.keys(await import(catalog.models.import)).sort(),
    [...catalog.models.exports].sort(),
  );
});
