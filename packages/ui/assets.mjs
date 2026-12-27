import { copyFileSync } from "node:fs";
copyFileSync("src/styles.css", "dist/styles.css");
copyFileSync("../../LICENSE", "dist/LICENSE");
