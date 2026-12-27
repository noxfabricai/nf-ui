import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { getComponent, listComponents } from "@noxfabric/ui-sdk";
import catalog from "@noxfabric/ui/components.json" with { type: "json" };

test("SDK mirrors the UI catalog and returns detached entries", () => {
  assert.deepEqual(listComponents(), catalog.components);
  getComponent("ResourceWizard").name = "changed";
  assert.equal(getComponent("resourcewizard").name, "ResourceWizard");
  assert.equal(getComponent("missing"), undefined);
});

test("CLI keeps JSON machine-readable and supports an explicit banner", () => {
  const run = (...args) =>
    execFileSync(process.execPath, ["packages/cli/cli.mjs", ...args], {
      encoding: "utf8",
    });
  assert.deepEqual(
    JSON.parse(run("show", "DiffViewer", "--json")),
    getComponent("DiffViewer"),
  );
  assert.match(run("banner"), /NoxFabric UI/);
});
