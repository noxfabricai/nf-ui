#!/usr/bin/env node
import { getComponent, listComponents } from "@noxfabric/ui-sdk";
import { banner } from "./banner.mjs";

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
} else if (!operand && command === "banner" && !json) {
  process.stdout.write(banner);
} else if (!operand && ["--help", "help"].includes(command) && !json) {
  if (process.stdout.isTTY) process.stdout.write(banner);
  console.log(
    "noxfabric list [query] [--json]\nnoxfabric show <component> [--json]\nnoxfabric banner",
  );
} else {
  console.error("Invalid arguments. Run noxfabric --help.");
  process.exitCode = 1;
}
