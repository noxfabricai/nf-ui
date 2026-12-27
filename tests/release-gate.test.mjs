import assert from "node:assert/strict";
import test from "node:test";
import { evaluateRelease } from "../.github/scripts/release-gate.mjs";

const completed = { state: "closed", state_reason: "completed" };
const ready = {
  plan: { milestone: 5, version: "0.6.0" },
  issues: [completed],
  sha: "tested-main",
  checkedSha: "tested-main",
  conclusion: "success",
  packageVersions: { ui: "0.6.0", "ui-sdk": "0.6.0", cli: "0.6.0" },
};

test("release gate requires completed milestone work and the intended package versions", () => {
  assert.equal(evaluateRelease(ready), null);
  for (const issue of [
    { state: "open" },
    { state: "closed", state_reason: "not_planned" },
  ]) {
    assert.match(
      evaluateRelease({ ...ready, issues: [completed, issue] }),
      /closed as completed/,
    );
  }
  assert.match(evaluateRelease({ ...ready, issues: [] }), /no issues/);
  assert.match(
    evaluateRelease({
      ...ready,
      packageVersions: { ...ready.packageVersions, cli: "0.5.0" },
    }),
    /match the release plan/,
  );
});

test("release gate fails on stale, unfinished and failed Foundation CI", () => {
  assert.match(
    evaluateRelease({ ...ready, checkedSha: "previous-main" }),
    /Foundation CI/,
  );
  for (const conclusion of [null, "failure", "cancelled"]) {
    assert.match(evaluateRelease({ ...ready, conclusion }), /Foundation CI/);
  }
  assert.throws(
    () =>
      evaluateRelease({ ...ready, plan: { ...ready.plan, version: "latest" } }),
    /SemVer/,
  );
});
