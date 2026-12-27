import { readFileSync } from "node:fs";
import { substituteVars } from "./cli/color.mjs";

const css = readFileSync(
  new URL("ui/src/styles.css", import.meta.url),
  "utf8",
).replace(/\/\*[\s\S]*?\*\//g, "");

function declarations(selector) {
  const start = css.indexOf("\n" + selector + " {");
  if (start < 0) throw Error("Missing token block: " + selector);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  return Object.fromEntries(
    [...body.matchAll(/(--nf-[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [
      name,
      value
        .replace(/\s+/g, " ")
        .replace(/\( /g, "(")
        .replace(/ \)/g, ")")
        .trim(),
    ]),
  );
}
const base = declarations(".nf-root");
const themed = declarations('.nf-root:not([data-theme="light"])');

/** Selects one side of the mode switches and keeps the other references. */
const select = (tokens, mode) =>
  Object.fromEntries(
    Object.entries(tokens).map(([name, value]) => [
      name,
      substituteVars(value, (ref, fallback) =>
        ref === "--nf-when-" + mode
          ? fallback
          : ref.startsWith("--nf-when-")
            ? ""
            : `var(${ref}${fallback === undefined ? "" : ", " + fallback})`,
      ).trim(),
    ]),
  );
/** Token expressions per mode, including brand inputs and derived colors. */
export const expressions = {
  light: select(base, "light"),
  dark: select({ ...base, ...themed }, "dark"),
};
/** The light half of the shared block, which must match the light defaults. */
export const themedLight = select(themed, "light");
export const themedNames = Object.keys({ ...themed, ...base }).filter(
  (name) =>
    !name.startsWith("--nf-derived-") &&
    (themed[name] || base[name].includes("--nf-when-")),
);
export const brandInputs = [
  ...new Set(
    [...Object.values(base), ...Object.values(themed)].flatMap((value) =>
      value.match(/--nf-brand-[\w-]+/g),
    ),
  ),
].filter(Boolean);

const unbranded = (value) =>
  substituteVars(value, (ref, fallback) =>
    /^--nf-(brand|derived)-/.test(ref)
      ? unbranded(fallback ?? "")
      : `var(${ref})`,
  );
const defaults = (tokens) =>
  Object.fromEntries(
    Object.entries(tokens)
      .filter(([name]) => !name.startsWith("--nf-derived-"))
      .map(([name, value]) => [
        name,
        name === "--nf-font-heading" ? "inherit" : unbranded(value),
      ]),
  );
/** Default token values, as published in tokens.json. */
export const tokens = {
  light: defaults(expressions.light),
  dark: defaults(expressions.dark),
  compact: declarations('.nf-root[data-density="compact"]'),
};
