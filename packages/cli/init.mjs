import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { banner } from "./banner.mjs";

const lockfiles = {
  "pnpm-lock.yaml": "pnpm",
  "yarn.lock": "yarn",
  "bun.lock": "bun",
  "bun.lockb": "bun",
  "package-lock.json": "npm",
};
const managers = ["npm", "pnpm", "yarn", "bun"];

/** The folder and its parents, up to the root of the repository. */
function* parents(folder) {
  for (let current = resolve(folder); ; current = dirname(current)) {
    yield current;
    if (existsSync(join(current, ".git")) || current === dirname(current))
      return;
  }
}

const readPackage = (folder) => {
  const file = join(folder, "package.json");
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined;
};

/**
 * The package manager of the project. In a monorepo the lockfile is in a parent
 * folder. A project without one uses the manager that started this command.
 */
export function packageManager(folder, agent = "") {
  for (const parent of parents(folder)) {
    const named = String(readPackage(parent)?.packageManager ?? "").split(
      "@",
    )[0];
    if (managers.includes(named)) return named;
    const lockfile = Object.keys(lockfiles).find((name) =>
      existsSync(join(parent, name)),
    );
    if (lockfile) return lockfiles[lockfile];
  }
  const started = agent.split("/")[0];
  return managers.includes(started) ? started : "npm";
}

const nextSteps = `
Import the stylesheet once, in the entry file or the root layout:

  import "@noxfabric/ui/styles.css"

Then put components inside Theme:

  import { Theme, StatusIndicator } from "@noxfabric/ui"

  <Theme theme="system">
    <StatusIndicator status="success">Ready</StatusIndicator>
  </Theme>

Components and examples: https://noxfabricai.github.io/nf-ui/
`;

/** Shows the banner and adds @noxfabric/ui to the project. Returns an exit code. */
export function init(folder = process.cwd(), env = process.env) {
  let project;
  try {
    project = readPackage(folder);
  } catch (error) {
    console.error("Could not read package.json: " + error.message);
    return 1;
  }
  if (!project) {
    console.error(
      "No package.json in this folder. Run this command in the folder of your React app.",
    );
    return 1;
  }
  console.log(banner);
  if (
    project.dependencies?.["@noxfabric/ui"] ??
    project.devDependencies?.["@noxfabric/ui"]
  ) {
    console.log("@noxfabric/ui is already in package.json.");
  } else {
    const manager = packageManager(folder, env.npm_config_user_agent);
    const args = [manager === "npm" ? "install" : "add", "@noxfabric/ui"];
    console.log(`> ${manager} ${args.join(" ")}\n`);
    // Windows runs package managers through .cmd files, which need a shell.
    const { status, error } = spawnSync(manager, args, {
      cwd: folder,
      env,
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    if (error || status !== 0) {
      console.error(
        `\n@noxfabric/ui was not installed. ` +
          (error
            ? `Could not start ${manager}: ${error.message}`
            : `See the output of ${manager} above.`),
      );
      return status || 1;
    }
  }
  console.log(nextSteps.trimEnd());
  return 0;
}
