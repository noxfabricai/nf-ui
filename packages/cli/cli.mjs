#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { getComponent, listComponents } from "@noxfabric/ui-sdk";
import { banner } from "./banner.mjs";
import { init } from "./init.mjs";
import { createTheme } from "./theme.mjs";

const args = process.argv.slice(2);
const json = args.includes("--json");
const [command = "help", operand, ...extra] = args.filter(
  (arg) => arg !== "--json",
);

if (!extra.length && command === "list") {
  const entries = listComponents({ query: operand });
  console.log(
    json
      ? JSON.stringify(entries, null, 2)
      : entries.map((entry) => entry.name + "  " + entry.useWhen).join("\n"),
  );
} else if (!extra.length && command === "show" && operand) {
  const entry = getComponent(operand);
  if (!entry) {
    console.error("Unknown component: " + operand);
    process.exitCode = 1;
  } else {
    console.log(
      json
        ? JSON.stringify(entry, null, 2)
        : [entry.name, entry.useWhen, entry.description, entry.example]
            .filter(Boolean)
            .join("\n\n"),
    );
  }
} else if (!extra.length && command === "theme" && operand) {
  try {
    const { css, checks } = createTheme(
      JSON.parse(readFileSync(operand, "utf8")),
    );
    if (json) console.log(JSON.stringify({ css, checks }, null, 2));
    else {
      process.stdout.write(css);
      // Findings go to stderr so stdout stays a valid stylesheet.
      const failed = checks.filter((check) => !check.passes);
      for (const check of failed)
        console.error(
          `Low contrast in ${check.theme}: ${check.foreground} on ${check.background} is ${check.ratio}:1, minimum ${check.minimum}:1`,
        );
      console.error(
        `${checks.length - failed.length} of ${checks.length} contrast checks passed. They cover listed token pairs only, so test your own screens too.`,
      );
    }
  } catch (error) {
    console.error("Could not create the theme: " + error.message);
    process.exitCode = 1;
  }
} else if (!operand && command === "init" && !json) {
  process.exitCode = init();
} else if (!operand && command === "banner" && !json) {
  process.stdout.write(banner);
} else if (!operand && ["--help", "help"].includes(command) && !json) {
  if (process.stdout.isTTY) process.stdout.write(banner);
  console.log(
    "noxfabric init\nnoxfabric list [query] [--json]\nnoxfabric show <component> [--json]\nnoxfabric theme <brand.json> [--json]\nnoxfabric banner",
  );
} else {
  console.error("Invalid arguments. Run noxfabric --help.");
  process.exitCode = 1;
}
