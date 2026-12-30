import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { themedNames, tokens } from "./theme-tokens.mjs";

const file = (path) => new URL(path, import.meta.url);
const read = (path) => readFileSync(file(path), "utf8");
const catalog = JSON.parse(read("ui/components.json"));
const pkg = JSON.parse(read("ui/package.json"));

export const site = "https://ui.noxfabric.com/";
/** Folder of the installed files, inside the components folder of the app. */
export const folder = "nf-ui";

function source(module) {
  for (const extension of [".tsx", ".ts"])
    try {
      return { name: module + extension, text: read("ui/src/" + module + extension) };
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  throw Error("Missing source module: " + module);
}
const relative = /(from\s+|import\s+|import\()"\.\/([\w-]+)\.js"/g;
const external = /(?:from|import)\s+"([^."][^"]*)"/g;

/** The module and every module it imports, types included. */
export function closure(...modules) {
  const seen = new Set();
  const visit = (module) => {
    if (seen.has(module)) return;
    seen.add(module);
    for (const [, , next] of source(module).text.matchAll(relative)) visit(next);
  };
  modules.forEach(visit);
  return [...seen].sort();
}
/** Bundlers find a copied .ts file only when the import has no extension. */
export const localImports = (text) => text.replace(relative, '$1"./$2"');

const entry = (name, content) => ({
  path: folder + "/" + name,
  type: name.endsWith(".tsx") ? "registry:component" : "registry:file",
  target: "@components/" + folder + "/" + name,
  content,
});
const sources = (modules) =>
  modules.map((module) => {
    const { name, text } = source(module);
    return entry(name, localImports(text));
  });
function dependencies(modules) {
  const names = new Set();
  for (const module of modules)
    for (const [, name] of source(module).text.matchAll(external)) {
      if (name === "react") continue;
      const range = pkg.peerDependencies[name];
      if (!range) throw Error("Undeclared dependency: " + name);
      names.add(name + "@" + range);
    }
  return [...names];
}

export const itemName = (component) =>
  component
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
    .toLowerCase();
const moduleOf = (component) =>
  component.file ??
  (component.name === "CopyButton" ? "copy-button" : "primitives");

const shared = closure("primitives", "locale");
const isShadow = (name) => name.startsWith("--nf-shadow-");
/** Tailwind names for the tokens, which keep their values in the stylesheet. */
const themeVariables = Object.fromEntries([
  ...themedNames
    .filter((name) => !isShadow(name))
    .map((name) => ["color-" + name.slice(2), `var(${name})`]),
  ...Object.keys(tokens.light)
    .filter((name) => /^--nf-(radius|font|shadow)/.test(name))
    .map((name) => {
      const [, kind, rest] = name.match(/^--nf-(radius|font|shadow)-?(.*)$/);
      return [kind + "-nf" + (rest && "-" + rest), `var(${name})`];
    }),
]);

const setup =
  `Import "@/components/${folder}/styles.css" once, in the entry or root layout of your app. ` +
  `Then wrap your console in Theme from "@/components/${folder}/primitives".`;

/** Every item, with its files inline. Base is the URL that serves them. */
export function buildRegistry(base = site + "r/") {
  const foundation = {
    name: "foundation",
    type: "registry:item",
    title: "Foundation",
    description:
      "Theme, Button, StatusIndicator, Metric, LocaleProvider, the stylesheet and its theme variables. Every other item installs it.",
    dependencies: [],
    registryDependencies: [],
    files: [
      ...sources(shared),
      entry("styles.css", read("ui/src/styles.css")),
      entry("LICENSE", read("../LICENSE")),
    ],
    cssVars: { theme: themeVariables },
    docs: setup,
  };
  const item = (name, modules, rest) => {
    const files = closure(...modules);
    return {
      name,
      type: "registry:item",
      ...rest,
      dependencies: dependencies(files),
      registryDependencies: [base + "foundation.json"],
      files: sources(files.filter((module) => !shared.includes(module))),
    };
  };
  const items = [
    foundation,
    ...catalog.components.map((component) =>
      item(itemName(component.name), [moduleOf(component)], {
        title: component.name,
        description: component.useWhen,
        categories: [(component.category ?? "Components").toLowerCase()],
        docs:
          `import { ${component.name} } from "@/components/${folder}/${moduleOf(component)}"\n\n` +
          component.example,
        meta: {
          boundary: component.boundary,
          reference: site + "reference.html#" + component.name,
        },
      }),
    ),
    item("models", ["models"], {
      title: "Models",
      description:
        "Functions without React for queries, saved views, time ranges, costs and the other data that the components show.",
    }),
    item("yaml", ["yaml"], {
      title: "YAML",
      description: "Reads and writes configuration drafts as YAML.",
    }),
  ];
  return items.map((value) => ({
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    ...value,
    author: "NoxFabric (https://github.com/noxfabricai)",
    meta: { version: pkg.version, ...value.meta },
  }));
}

/** Writes one file per item, and the index that lists and searches them. */
export function writeRegistry(directory, base) {
  const items = buildRegistry(base);
  rmSync(directory, { recursive: true, force: true });
  mkdirSync(directory, { recursive: true });
  const write = (name, value) =>
    writeFileSync(
      directory + "/" + name + ".json",
      JSON.stringify(value, null, 2) + "\n",
    );
  for (const value of items) write(value.name, value);
  write("registry", {
    $schema: "https://ui.shadcn.com/schema/registry.json",
    name: "nf-ui",
    homepage: site,
    items: items.map(({ $schema, files, ...value }) => ({
      ...value,
      files: files.map(({ content, ...rest }) => rest),
    })),
  });
  return items;
}
