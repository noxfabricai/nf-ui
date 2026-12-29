import { readFileSync, writeFileSync } from "node:fs";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { Examples, Landing, Page, Walkthrough } from "../dist/server/server.js";
const root = '<div id="root"></div>';
function prerender(path, element, expected) {
  const html = readFileSync(path, "utf8");
  const page = renderToString(element);
  if (!html.includes(root) || !page.includes(expected))
    throw Error("Missing prerendered content in " + path);
  writeFileSync(
    path,
    html.replace(root, () => '<div id="root">' + page + "</div>"),
  );
}
prerender("dist/docs/reference.html", createElement(Page), "StatusIndicator");
prerender(
  "dist/docs/index.html",
  createElement(Landing, { Walkthrough, Examples }),
  "control plane.",
);
