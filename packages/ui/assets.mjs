import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
copyFileSync("src/styles.css", "dist/styles.css");
copyFileSync("../../LICENSE", "dist/LICENSE");
const css = readFileSync("src/styles.css", "utf8");
writeFileSync("dist/styles.layer.css", "@layer nf-ui {\n" + css + "\n}\n");
