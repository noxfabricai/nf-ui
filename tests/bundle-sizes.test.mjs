import assert from "node:assert/strict";
import test from "node:test";
import {
  leftover,
  measure,
  overBudget,
  readBudgets,
  updateBudgets,
} from "../packages/bundle-sizes.mjs";

test("every public export and the stylesheet are within their size budget", async () => {
  const sizes = await measure();
  assert.ok(sizes["@noxfabric/ui"].Button.gzip > 0);
  assert.ok(sizes.stylesheets["styles.css"].gzip > 0);
  assert.deepEqual(
    overBudget(sizes, readBudgets()),
    [],
    "Import less, or run npm run sizes -- --write and explain the new budget",
  );
});

test("an import brings no code that it does not use", async () => {
  for (const entry of ["", "/models", "/yaml"])
    assert.equal(await leftover("@noxfabric/ui" + entry), "", entry);
});

test("budgets report growth, new exports and removed exports", () => {
  const sizes = {
    ui: { Small: { gzip: 90 }, Big: { gzip: 2000 }, New: { gzip: 10 } },
  };
  const budgets = { ui: { Small: 100, Big: 1500, Gone: 80 } };
  const problems = overBudget(sizes, budgets);
  assert.equal(problems.length, 3);
  assert.match(problems[0], /Big is 2000 bytes.*1500/);
  assert.match(problems[1], /New has no budget/);
  assert.match(problems[2], /Gone has a budget but is not exported/);

  const updated = updateBudgets(sizes, budgets);
  assert.deepEqual(updated, { ui: { Small: 100, Big: 2200, New: 60 } });
  assert.deepEqual(overBudget(sizes, updated), []);
});
