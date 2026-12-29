import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { getComponent, listComponents } from "@noxfabric/ui-sdk";
import catalog from "@noxfabric/ui/components.json" with { type: "json" };
import sdkCatalog from "@noxfabric/ui-sdk/components.json" with { type: "json" };

test("SDK mirrors the UI catalog and returns detached entries", () => {
  assert.deepEqual(listComponents(), catalog.components);
  getComponent("ResourceWizard").name = "changed";
  assert.equal(getComponent("resourcewizard").name, "ResourceWizard");
  assert.equal(getComponent("missing"), undefined);
});

test("the public SDK catalog matches the UI catalog including customization metadata", () => {
  assert.deepEqual(sdkCatalog, catalog);
  assert.ok(sdkCatalog.theming.groups.length);
  assert.equal(sdkCatalog.localization.import, "@noxfabric/ui/messages");
  assert.ok(sdkCatalog.components.find((entry) => entry.name === "Panel").styling.parts.includes("panel"));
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
  assert.match(run("banner"), /^ _   _ [^]*NoxFabric UI/);
});

test("the layered stylesheet contains the full default stylesheet and is exported", () => {
  const plain = readFileSync(
    new URL(import.meta.resolve("@noxfabric/ui/styles.css")),
    "utf8",
  );
  const layered = readFileSync(
    new URL(import.meta.resolve("@noxfabric/ui/styles.layer.css")),
    "utf8",
  );
  assert.equal(layered, "@layer nf-ui {\n" + plain + "\n}\n");
  assert.deepEqual(getComponent("Panel").styling.parts, [
    "panel", "panel-header", "panel-footer",
  ]);
});
