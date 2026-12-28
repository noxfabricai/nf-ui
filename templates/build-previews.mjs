/**
 * Installs the console templates from their lockfiles and builds each one into
 * the docs site, at templates/<name>/. Run it after the docs are built.
 */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const names = [
  "cloud-console-dashboard",
  "collection-explorer",
  "message-inspector",
  "observability-workspace",
  "deployment-console",
  "topology-explorer",
  "provisioning-wizard",
  "identity-access-console",
  "billing-usage-portal",
];
const run = (cwd, ...args) =>
  new Promise((resolve, reject) => {
    spawn("npm", args, { cwd, stdio: "inherit" })
      .on("error", reject)
      .on("exit", (code) =>
        code === 0
          ? resolve()
          : reject(new Error(`npm ${args.join(" ")} failed in ${cwd}`)),
      );
  });

await Promise.all(
  names.map(async (name) => {
    const project = fileURLToPath(new URL(name, import.meta.url));
    const out = fileURLToPath(
      new URL("../apps/vite/dist/docs/templates/" + name, import.meta.url),
    );
    await run(project, "ci", "--no-audit", "--no-fund");
    await run(project, "run", "build", "--", "--outDir", out, "--emptyOutDir");
  }),
);
