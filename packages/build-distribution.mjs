import { copyFileSync, writeFileSync } from "node:fs";
import banner from "./ui/banner.cjs";

const file = (path) => new URL(path, import.meta.url);
copyFileSync(file("ui/components.json"), file("ui-sdk/components.json"));
for (const directory of ["ui-sdk", "cli"]) {
  copyFileSync(file("../LICENSE"), file(directory + "/LICENSE"));
}
writeFileSync(file("cli/banner.mjs"), "export const banner = " + JSON.stringify(banner) + ";\n");
