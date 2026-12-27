import { parseDocument, stringify } from "yaml";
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
      throw Error(
        `YAML ${problem.code} at line ${at?.line ?? 1}, column ${at?.col ?? 1}`,
      );
    }
    return doc.toJS({ maxAliasCount: 50 });
  },
};
