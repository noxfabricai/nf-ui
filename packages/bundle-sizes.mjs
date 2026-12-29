/**
 * Measures what each public export adds to an app: the bundled and minified
 * code of that one import, and its gzip size. React and yaml are not included,
 * because the app brings them. `npm run sizes` prints the sizes and compares
 * them with bundle-budgets.json. Add `-- --write` to set a new budget for the
 * exports that have none or are over it.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "vite";

const entries = [
  "@noxfabric/ui",
  "@noxfabric/ui/messages",
  "@noxfabric/ui/models",
  "@noxfabric/ui/yaml",
];
const stylesheets = ["styles.css", "styles.layer.css"];
const budgetFile = new URL("bundle-budgets.json", import.meta.url);

async function bundle(source, { keepModules = false } = {}) {
  const id = "\0sizes.js";
  const { output } = await build({
    configFile: false,
    logLevel: "silent",
    plugins: [
      {
        name: "sizes",
        enforce: "pre",
        resolveId: (request) => (request === "sizes" ? id : undefined),
        load: (request) => (request === id ? source : undefined),
        // Package modules without this are dropped whole when nothing is used.
        transform: (code) =>
          keepModules ? { code, moduleSideEffects: true } : undefined,
      },
    ],
    build: {
      write: false,
      target: "es2022",
      modulePreload: false,
      rolldownOptions: {
        input: "sizes",
        preserveEntrySignatures: "strict",
        external: [/^react(-dom)?($|\/)/, "yaml"],
        output: { format: "es" },
      },
    },
  });
  return output;
}

const sizeOf = (code) => ({
  minified: Buffer.byteLength(code),
  gzip: gzipSync(code).length,
});

/** The size of every export, by entry point. */
export async function measure() {
  const sizes = {};
  for (const entry of entries) {
    sizes[entry] = {};
    for (const name of Object.keys(await import(entry)).sort()) {
      const [chunk] = await bundle(
        `export { ${name} } from ${JSON.stringify(entry)}`,
      );
      sizes[entry][name] = sizeOf(chunk.code);
    }
  }
  sizes.stylesheets = {};
  for (const file of stylesheets) {
    const output = await bundle(`import "@noxfabric/ui/${file}"`);
    const css = output.find(({ fileName }) => fileName.endsWith(".css"));
    sizes.stylesheets[file] = sizeOf(css.source);
  }
  return sizes;
}

/**
 * The code that stays when an app loads the modules of an entry point and uses
 * nothing of them. An import from the same module would ship it too.
 */
export async function leftover(entry) {
  const [chunk] = await bundle(`import ${JSON.stringify(entry)}`, {
    keepModules: true,
  });
  // An import without names, such as import"react", is not library code.
  return chunk.code.replace(/import\s*"[^"]+";?/g, "").trim();
}

/** One line for each export that is over its budget, has none or is gone. */
export function overBudget(sizes, budgets) {
  const problems = [];
  for (const [entry, exports] of Object.entries(sizes)) {
    for (const [name, { gzip }] of Object.entries(exports)) {
      const budget = budgets[entry]?.[name];
      if (budget === undefined)
        problems.push(`${entry} ${name} has no budget.`);
      else if (gzip > budget)
        problems.push(
          `${entry} ${name} is ${gzip} bytes with gzip. Its budget is ${budget}.`,
        );
    }
  }
  for (const [entry, names] of Object.entries(budgets))
    for (const name of Object.keys(names))
      if (!sizes[entry]?.[name])
        problems.push(`${entry} ${name} has a budget but is not exported.`);
  return problems;
}

/** Keeps the budgets that hold. The others get 10% above the size, or 50 bytes. */
export const updateBudgets = (sizes, budgets) =>
  Object.fromEntries(
    Object.entries(sizes).map(([entry, exports]) => [
      entry,
      Object.fromEntries(
        Object.entries(exports).map(([name, { gzip }]) => {
          const budget = budgets[entry]?.[name];
          const next = Math.ceil((gzip + Math.max(gzip * 0.1, 50)) / 10) * 10;
          return [name, gzip <= budget ? budget : next];
        }),
      ),
    ]),
  );

export const readBudgets = () => JSON.parse(readFileSync(budgetFile, "utf8"));

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const sizes = await measure();
  if (process.argv.includes("--write"))
    writeFileSync(
      budgetFile,
      JSON.stringify(updateBudgets(sizes, readBudgets()), null, 2) + "\n",
    );
  const budgets = readBudgets();
  for (const [entry, exports] of Object.entries(sizes)) {
    console.log("\n" + entry);
    console.table(
      Object.fromEntries(
        Object.entries(exports).map(([name, size]) => [
          name,
          { ...size, budget: budgets[entry]?.[name] },
        ]),
      ),
    );
  }
  const problems = overBudget(sizes, budgets);
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exitCode = 1;
  }
}
