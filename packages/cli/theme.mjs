import {
  contrastRatio,
  mixColors,
  parseColor,
  substituteVars,
} from "./color.mjs";
import { colorNames, expressions } from "./tokens.mjs";

const modes = ["light", "dark"];
const inputName = (mode, name) => `--nf-brand-${mode}-${name}`;

/** Accepts { light: { accent: "#2563eb" }, dark: { ... } } with hex colors. */
export function readBrand(source) {
  const isObject = (value) =>
    value !== null && typeof value === "object" && !Array.isArray(value);
  if (!isObject(source)) throw Error("A brand must be a JSON object");
  const inputs = {};
  for (const [mode, colors] of Object.entries(source)) {
    if (!modes.includes(mode)) throw Error("Unknown theme: " + mode);
    if (!isObject(colors)) throw Error(mode + " must be an object of colors");
    for (const [name, value] of Object.entries(colors)) {
      if (!colorNames.includes(name))
        throw Error("Unknown color: " + mode + "." + name);
      if (
        typeof value !== "string" ||
        !/^#([\da-f]{3}|[\da-f]{6})$/i.test(value)
      )
        throw Error(mode + "." + name + " must be a #rgb or #rrggbb color");
      inputs[inputName(mode, name)] = value;
    }
  }
  if (!Object.keys(inputs).length) throw Error("The brand sets no colors");
  return inputs;
}

/** Resolves every color token the way the stylesheet does. */
export function resolveColors(mode, inputs = {}) {
  // Returns null for a value CSS would treat as invalid at computed-value time.
  const expand = (text) => {
    let valid = true;
    const value = substituteVars(text, (name, fallback) => {
      const found = lookup(name);
      if (found !== null) return found;
      const alternative = fallback === undefined ? null : expand(fallback);
      if (alternative === null) valid = false;
      return alternative ?? "";
    });
    return valid ? value : null;
  };
  const lookup = (name) => {
    if (name in inputs) return inputs[name];
    const expression = expressions[mode][name];
    return expression === undefined ? null : expand(expression);
  };
  return Object.fromEntries(
    colorNames.map((name) => [name, parseColor(lookup("--nf-" + name))]),
  );
}

export function checkContrast(mode, inputs = {}) {
  const colors = resolveColors(mode, inputs);
  const checks = [];
  const check = (foreground, background, minimum, front, back) => {
    const ratio = contrastRatio(
      front ?? colors[foreground],
      back ?? colors[background],
    );
    checks.push({
      theme: mode,
      foreground,
      background,
      ratio: Math.floor(ratio * 100) / 100,
      minimum,
      passes: ratio >= minimum,
    });
  };
  for (const text of ["ink", "sub"])
    for (const background of ["paper", "surface", "quiet", "tint"])
      check(text, background, 4.5);
  check("on-accent", "accent", 4.5);
  check("on-danger", "danger-fill", 4.5);
  for (const background of ["paper", "surface"])
    check("accent-ink", background, 4.5);
  // Matches the .nf-status mixes in the stylesheet.
  for (const status of ["success", "warning", "danger", "info"])
    check(
      status + " status text",
      status + " status fill",
      4.5,
      mixColors(colors[status], colors.ink, 0.45),
      mixColors(colors[status], colors.surface, 0.12),
    );
  for (const background of ["paper", "surface"])
    check("control-edge", background, 3);
  for (const background of ["paper", "surface", "quiet", "tint"])
    check("focus", background, 3);
  for (const name of colorNames.filter((name) => name.startsWith("chart-")))
    check(name, "surface", 3);
  return checks;
}

export function createTheme(source) {
  const inputs = readBrand(source);
  const css =
    ":root {\n" +
    Object.entries(inputs)
      .map(([name, value]) => `  ${name}: ${value};\n`)
      .join("") +
    "}\n";
  return { css, checks: modes.flatMap((mode) => checkContrast(mode, inputs)) };
}
