import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { packageManager } from "../packages/cli/init.mjs";

const cli = fileURLToPath(new URL("../packages/cli/cli.mjs", import.meta.url));

/** A folder with the given files, removed after the test. */
function folder(t, files) {
  const root = mkdtempSync(join(tmpdir(), "nf-ui-init-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

/** Runs the command with a package manager that only prints its arguments. */
function run(root, { manager = "npm", exit = 0, args = [] } = {}) {
  const bin = join(root, "fake-bin");
  mkdirSync(bin, { recursive: true });
  writeFileSync(
    join(bin, manager),
    `#!${process.execPath}\nconsole.log("RAN ${manager} " + process.argv.slice(2).join(" "));process.exitCode = ${exit};\n`,
  );
  chmodSync(join(bin, manager), 0o755);
  return spawnSync(process.execPath, [cli, "init", ...args], {
    cwd: root,
    encoding: "utf8",
    env: { PATH: bin + delimiter + process.env.PATH },
  });
}

test("init shows the banner, installs the package and prints the next steps", (t) => {
  const manifest = '{"name":"app"}';
  const root = folder(t, {
    "package.json": manifest,
    "package-lock.json": "{}",
  });
  const { status, stdout, stderr } = run(root);
  assert.equal(status, 0);
  assert.equal(stderr, "");
  const parts = [
    "NoxFabric UI",
    "RAN npm install @noxfabric/ui",
    '"@noxfabric/ui/styles.css"',
  ];
  const places = parts.map((part) => stdout.indexOf(part));
  assert.ok(
    places.every((place) => place >= 0),
    stdout,
  );
  assert.deepEqual(
    [...places].sort((a, b) => a - b),
    places,
  );
  assert.equal(stdout.split("NoxFabric UI").length, 2, "one banner");
  // No color codes, so logs and plain terminals stay readable.
  assert.doesNotMatch(stdout, /\u001b/);
  assert.equal(readFileSync(join(root, "package.json"), "utf8"), manifest);
});

test("init does not install the package twice", (t) => {
  const root = folder(t, {
    "package.json": '{"dependencies":{"@noxfabric/ui":"^0.8.0"}}',
  });
  const { status, stdout } = run(root);
  assert.equal(status, 0);
  assert.match(stdout, /already in package\.json/);
  assert.doesNotMatch(stdout, /RAN/);
});

test("init explains a failed installation and a missing project", (t) => {
  const failed = run(
    folder(t, { "package.json": "{}", "pnpm-lock.yaml": "" }),
    {
      manager: "pnpm",
      exit: 7,
    },
  );
  assert.equal(failed.status, 7);
  assert.match(failed.stdout, /RAN pnpm add @noxfabric\/ui/);
  assert.match(failed.stderr, /was not installed/);
  assert.doesNotMatch(failed.stdout, /styles\.css/);

  const empty = run(folder(t, {}));
  assert.equal(empty.status, 1);
  assert.match(empty.stderr, /No package\.json/);
  const broken = run(folder(t, { "package.json": "{" }));
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /Could not read package\.json/);
  assert.equal(
    run(folder(t, { "package.json": "{}" }), { args: ["--json"] }).status,
    1,
  );
});

test("init finds the package manager of the project", (t) => {
  const root = folder(t, {
    ".git/HEAD": "",
    "pnpm-lock.yaml": "",
    "apps/web/package.json": "{}",
    "apps/yarn/package.json": '{"packageManager":"yarn@4.9.0"}',
    "apps/bun/bun.lock": "",
    "other/.git/HEAD": "",
    "other/package.json": "{}",
  });
  const find = (path, agent) => packageManager(join(root, path), agent);
  assert.equal(find("apps/web", "npm/11.0.0 node/v24.0.0"), "pnpm");
  assert.equal(find("apps/yarn"), "yarn");
  assert.equal(find("apps/bun"), "bun");
  assert.equal(find("other", "yarn/4.9.0 npm/? node/v24.0.0"), "yarn");
  assert.equal(find("other"), "npm");
});
