import { parseDocument, stringify } from "yaml";
import { configErrors, modelError } from "./model-messages.js";
import type { ConfigCodec } from "./configuration.js";

/** Strict YAML for ConfigurationEditor. Kept out of the main entry so `yaml` stays optional. */
export const yamlCodec: ConfigCodec = {
  stringify: (value) => stringify(value),
  parse(text) {
    const doc = parseDocument(text, {
      schema: "core",
      strict: true,
      uniqueKeys: true,
      stringKeys: true,
    });
    const problem = doc.errors[0] ?? doc.warnings[0];
    if (problem) {
      const at = problem.linePos?.[0];
      throw modelError(Error, configErrors, "yamlSyntax", {
        code: problem.code,
        line: at?.line ?? 1,
        column: at?.col ?? 1,
      });
    }
    return doc.toJS({ maxAliasCount: 50 });
  },
};
