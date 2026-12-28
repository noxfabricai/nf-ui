import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { playgrounds, readData } from "../apps/vite/docs/playground-data.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const byName = (name) => playgrounds.find((p) => p.component === name);

test("the code that visitors copy type-checks", () => {
  // Inside the workspace, so that the package resolves.
  const directory = mkdtempSync(root + "tests/.playground-");
  try {
    const files = playgrounds.flatMap((playground) =>
      playground.samples.flatMap(({ data }, i) =>
        [false, true].map((live) => {
          const file = `${directory}/${playground.component}${i}${live}.tsx`;
          writeFileSync(
            file,
            playground.code({ data, live, theme: "dark", density: "compact" }),
          );
          return file;
        }),
      ),
    );
    execFileSync(
      process.execPath,
      [
        root + "node_modules/typescript/bin/tsc",
        ..."--noEmit --strict --jsx react-jsx --module esnext --moduleResolution bundler --target es2022 --skipLibCheck --types react --noUncheckedSideEffectImports false".split(
          " ",
        ),
        ...files,
      ],
      { encoding: "utf8", stdio: "pipe" },
    );
  } catch (error) {
    assert.fail(error.stdout ?? error);
  } finally {
    rmSync(directory, { recursive: true });
  }
});
test("samples pass the checks of their playground", () => {
  for (const playground of playgrounds)
    for (const { data } of playground.samples)
      assert.deepEqual(readData(playground, JSON.stringify(data)), { data });
});
test("data that the component cannot show is explained", () => {
  const error = (name, value) =>
    readData(byName(name), typeof value === "string" ? value : JSON.stringify(value))
      .error;
  assert.match(error("TraceWaterfall", "[{"), /not valid JSON/);
  assert.match(error("TraceWaterfall", {}), /list/);
  assert.match(error("TraceWaterfall", [null]), /Record 1 must be an object/);
  const span = { id: "a", label: "A", start: 0, durationMs: 1 };
  assert.match(error("TraceWaterfall", [span, span]), /repeats the id a/);
  assert.match(error("TraceWaterfall", [{ ...span, durationMs: -1 }]), /0 or more/);
  const log = { id: "1", time: 9e15, level: "info", message: "Hi" };
  assert.match(error("LiveLogViewer", [log]), /range/);
  assert.match(error("LiveLogViewer", [{ ...log, level: 3 }]), /level with text/);
  assert.match(error("DiffViewer", { before: {} }), /before and after/);
  assert.match(error("DiffViewer", " ".repeat(100001)), /100,000/);
});
test("playgrounds stay out of the published package", () => {
  const files = JSON.parse(
    execFileSync("npm", ["pack", "--dry-run", "--json", "-w", "@noxfabric/ui"], {
      cwd: root,
      encoding: "utf8",
    }),
  )[0].files.map((file) => file.path);
  assert(files.includes("dist/index.js"));
  assert.deepEqual(files.filter((path) => /playground|registry/.test(path)), []);
  assert(!readdirSync(root + "packages/ui/src").some((f) => /playground/.test(f)));
});
