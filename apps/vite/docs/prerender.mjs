import { readFileSync, writeFileSync } from "node:fs";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { Page } from "../dist/server/page.js";
const path = "dist/docs/index.html";
const html = readFileSync(path, "utf8");
const page = renderToString(createElement(Page));
if (
  !html.includes('<div id="root"></div>') ||
  !page.includes("StatusIndicator")
)
  throw Error("Missing prerendered component documentation");
writeFileSync(
  path,
  html.replace(
    '<div id="root"></div>',
    () => '<div id="root">' + page + "</div>",
  ),
);
