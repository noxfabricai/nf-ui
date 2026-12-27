import { copyFileSync, writeFileSync } from "node:fs";
import banner from "./ui/banner.cjs";
import { expressions, themedNames } from "./theme-tokens.mjs";

const file = (path) => new URL(path, import.meta.url);
copyFileSync(file("ui/components.json"), file("ui-sdk/components.json"));
for (const directory of ["ui-sdk", "cli"]) {
  copyFileSync(file("../LICENSE"), file(directory + "/LICENSE"));
}
writeFileSync(file("cli/banner.mjs"), "export const banner = " + JSON.stringify(banner) + ";\n");
const isColor = (name) => !/shadow|hover|pressed|backdrop/.test(name);
writeFileSync(
  file("cli/tokens.mjs"),
  "export const expressions = " +
    JSON.stringify(expressions) +
    ";\nexport const colorNames = " +
    JSON.stringify(
      themedNames.filter(isColor).map((name) => name.replace("--nf-", "")),
    ) +
    ";\n",
);
