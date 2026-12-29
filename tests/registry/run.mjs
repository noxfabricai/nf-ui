/**
 * Installs the generated registry with the shadcn CLI into a clean Vite app and
 * a clean Next.js app, builds both, and compares the copied components with the
 * packaged ones in a browser. Run `npm run build:ui` first.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { writeRegistry } from "../../packages/registry.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));
const work = mkdtempSync(join(tmpdir(), "nf-ui-registry-"));
const origin = "http://127.0.0.1:4461";
const nextOrigin = "http://127.0.0.1:4462";
const env = { ...process.env, CI: "1", NEXT_TELEMETRY_DISABLED: "1" };
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
};
const running = new Set();
const start = (cwd, command, args) => {
  const child = spawn(command, args, { cwd, env });
  running.add(child);
  child.on("close", () => running.delete(child));
  return child;
};
const run = (cwd, command, ...args) =>
  new Promise((resolve, reject) => {
    const child = start(cwd, command, args);
    child.stdin.end();
    let out = "",
      errors = "";
    child.stdout.on("data", (chunk) => (out += chunk));
    child.stderr.on("data", (chunk) => (errors += chunk));
    child.on("error", reject);
    child.on("close", (code) =>
      code
        ? reject(Error([command, ...args.slice(0, 4), out, errors].join(" ")))
        : resolve(out),
    );
  });
const bin = (app, name) => join(app, "node_modules/.bin", name);
const add = (app, ...items) =>
  run(app, bin(app, "shadcn"), "add", "--yes", ...items);
async function prepare(name) {
  const app = join(work, name);
  cpSync(join(root, "tests/registry", name), app, {
    recursive: true,
    filter: (path) => !/node_modules|\.next|\/dist/.test(path.slice(root.length)),
  });
  await run(app, "npm", "ci", "--no-audit", "--no-fund");
  return app;
}
/** The copy must match the source, apart from the folder it is in. */
function unchanged(items, components) {
  for (const { files } of items)
    for (const { target, content } of files)
      assert.equal(
        readFileSync(target.replace("@components", components), "utf8").trim(),
        content.trim(),
        target + " changed during the installation",
      );
}

async function viteApp(items) {
  const app = await prepare("vite");
  await add(app, ...items.map((item) => "@nf-ui/" + item.name));
  unchanged(items, app + "/src/components");
  assert.match(
    readFileSync(join(app, "src/index.css"), "utf8"),
    /--color-nf-ink: var\(--nf-ink\)/,
  );
  const [{ filename }] = JSON.parse(
    await run(
      root,
      "npm",
      ...["pack", "--json", "-w", "@noxfabric/ui", "--pack-destination", work],
    ),
  );
  await run(app, "npm", "install", "--no-save", "--no-audit", join(work, filename));
  await run(app, "npm", "run", "build");
  console.log("Vite: installed, unchanged and built", items.length, "items");
}

/** Asks the MCP server of the CLI for an item, as a coding agent would. */
async function mcp(app) {
  const child = start(app, bin(app, "shadcn"), ["mcp"]);
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  let id = 0;
  const send = (message) =>
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\n");
  const ask = async (method, params) => {
    send({ id: ++id, method, params });
    for (;;) {
      const { value, done } = await lines.next();
      if (done) throw Error("The MCP server stopped");
      const message = JSON.parse(value);
      if (message.id === id) return message.result;
    }
  };
  await ask("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "nf-ui-test", version: "1" },
  });
  send({ method: "notifications/initialized" });
  const call = async (name, args) => {
    const result = await ask("tools/call", { name, arguments: args });
    assert(!result.isError, JSON.stringify(result));
    return result.content.map((part) => part.text).join("\n");
  };
  assert.match(
    await call("search_items_in_registries", {
      registries: ["@nf-ui"],
      query: "trace",
    }),
    /trace-waterfall/,
  );
  assert.match(
    await call("view_items_in_registries", { items: ["@nf-ui/data-table"] }),
    /data-table/,
  );
  child.kill();
  console.log("MCP: found and read an item");
}

async function nextApp() {
  const app = await prepare("next");
  await add(app, origin + "/r/data-table.json");
  await add(app, "@nf-ui/live-log-viewer");
  assert(!existsSync(join(app, "components/nf-ui/costs.tsx")));
  await Promise.all([run(app, "npm", "run", "build"), mcp(app)]);
  const port = nextOrigin.split(":").pop();
  const child = start(app, bin(app, "next"), ["start", "-p", port]);
  await new Promise((resolve, reject) => {
    child.stdout.on("data", (chunk) => /Ready/.test(chunk) && resolve());
    child.on("close", () => reject(Error("next start stopped")));
  });
  console.log("Next.js: installed by URL and by name, and built");
}

const styles = () =>
  [...document.querySelectorAll(".nf-root, .nf-root *")].map((node) => {
    const style = getComputedStyle(node);
    return [
      node.tagName + "." + (node.getAttribute("class") ?? ""),
      Object.fromEntries([...style].map((k) => [k, style.getPropertyValue(k)])),
    ];
  });
async function inBrowser(browser) {
  const open = async (url) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const problems = [];
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
    await page.goto(url);
    return { page, problems };
  };
  const copied = await open(origin + "/index.html");
  const packed = await open(origin + "/package.html");
  for (const { page } of [copied, packed])
    await page.getByRole("table", { name: "Services" }).last().waitFor();
  const [actual, expected] = [
    await copied.page.evaluate(styles),
    await packed.page.evaluate(styles),
  ];
  assert(expected.length > 200);
  assert.deepEqual(actual, expected);
  assert.deepEqual([...copied.problems, ...packed.problems], []);
  console.log("Vite: same computed styles on", expected.length, "elements");

  const { page, problems } = await open(nextOrigin);
  await page.getByText("Worker connected").click();
  await page.getByRole("button", { name: "Copy path" }).waitFor();
  assert.equal(
    await page
      .getByRole("main")
      .evaluate((node) => getComputedStyle(node).backgroundColor),
    "rgb(10, 10, 10)",
  );
  assert.deepEqual(problems, []);
  console.log("Next.js: hydrated without errors");
}

let server, browser;
try {
  const items = writeRegistry(join(work, "r"), origin + "/r/");
  server = createServer((request, response) => {
    const { pathname } = new URL(request.url, origin);
    const path = join(work, pathname.startsWith("/r/") ? "" : "vite/dist", pathname);
    if (!existsSync(path)) return response.writeHead(404).end();
    response.writeHead(200, { "Content-Type": types[extname(path)] ?? "" });
    response.end(readFileSync(path));
  });
  await new Promise((done) => server.listen(4461, "127.0.0.1", done));
  await Promise.all([viteApp(items), nextApp()]);
  browser = await chromium.launch();
  await inBrowser(browser);
} finally {
  await browser?.close();
  for (const child of running) child.kill();
  server?.close();
  rmSync(work, { recursive: true, force: true });
}
