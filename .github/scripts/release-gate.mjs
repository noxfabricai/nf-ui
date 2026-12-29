import { appendFileSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

export const packages = ["ui", "ui-sdk", "cli"];

function validatePlan(plan) {
  if (
    !Number.isSafeInteger(plan.milestone) ||
    plan.milestone < 1 ||
    !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(plan.version)
  ) {
    throw new Error(
      "release-plan.json requires a milestone number and a stable SemVer version.",
    );
  }
}

/** The release notes link to this heading. */
export const hasChangelogEntry = (changelog, version) =>
  changelog.split(/\r?\n/).includes("## " + version);

export function evaluateRelease({
  plan,
  packageVersions,
  changelog,
  issues,
  sha,
  checkedSha,
  conclusion,
}) {
  validatePlan(plan);
  if (!issues.length) return "The release milestone has no issues.";
  if (
    issues.some(
      (issue) => issue.state !== "closed" || issue.state_reason !== "completed",
    )
  ) {
    return "Every issue in the release milestone must be closed as completed.";
  }
  if (!sha || checkedSha !== sha || conclusion !== "success") {
    return "Foundation CI has not passed on the current main commit.";
  }
  if (packages.some((name) => packageVersions[name] !== plan.version)) {
    return "The three workspace package versions must match the release plan.";
  }
  if (!hasChangelogEntry(changelog, plan.version)) {
    return "CHANGELOG.md needs an entry for the planned version.";
  }
  return null;
}

async function github(endpoint) {
  const response = await fetch("https://api.github.com/" + endpoint, {
    headers: {
      accept: "application/vnd.github+json",
      authorization: "Bearer " + process.env.GH_TOKEN,
      "x-github-api-version": "2022-11-28",
    },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok)
    throw new Error(`GitHub answered ${response.status} for ${endpoint}.`);
  return response.json();
}

async function* pages(endpoint) {
  for (let page = 1; ; page++) {
    const items = await github(
      endpoint +
        (endpoint.includes("?") ? "&" : "?") +
        "per_page=100&page=" +
        page,
    );
    yield* items;
    if (items.length < 100) return;
  }
}

async function main() {
  const plan = JSON.parse(readFileSync("release-plan.json", "utf8"));
  const repository = process.env.GITHUB_REPOSITORY;
  if (repository !== "noxfabricai/nf-ui")
    throw new Error("Release automation is scoped to noxfabricai/nf-ui.");
  validatePlan(plan);

  const sha = execFileSync("git", ["rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();
  const remote = (await github(`repos/${repository}/git/ref/heads/main`)).object
    .sha;
  const expected = process.env.EXPECTED_RELEASE_SHA;
  const issues = (
    await Array.fromAsync(
      pages(`repos/${repository}/issues?milestone=${plan.milestone}&state=all`),
    )
  ).filter((issue) => !issue.pull_request);
  const { workflow_runs: runs } = await github(
    `repos/${repository}/actions/workflows/check.yml/runs?branch=main&event=push&head_sha=${sha}&per_page=1`,
  );
  const packageVersions = Object.fromEntries(
    packages.map((name) => [
      name,
      JSON.parse(readFileSync(`packages/${name}/package.json`, "utf8")).version,
    ]),
  );
  const released = (
    await Array.fromAsync(pages(`repos/${repository}/releases`))
  ).some(
    (release) => release.tag_name === "v" + plan.version && !release.draft,
  );
  const candidateChanged =
    sha !== remote ||
    (process.env.GITHUB_SHA && sha !== process.env.GITHUB_SHA) ||
    (expected && sha !== expected);
  const reason = released
    ? "The planned release is already published."
    : candidateChanged
      ? "The candidate is no longer the current main commit."
      : evaluateRelease({
          plan,
          packageVersions,
          changelog: readFileSync("CHANGELOG.md", "utf8"),
          issues,
          sha,
          checkedSha: runs[0]?.head_sha,
          conclusion: runs[0]?.conclusion,
        });
  const output = reason
    ? "ready=false\n"
    : `ready=true\nsha=${sha}\nversion=${plan.version}\nmilestone=${plan.milestone}\n`;
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT, output);
  console.log(
    reason ??
      `Milestone ${plan.milestone} is ready for v${plan.version} at ${sha}.`,
  );
  if (reason && expected && !released) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main();
