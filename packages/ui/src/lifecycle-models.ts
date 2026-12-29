import { fieldErrors, inEnglish, type Translate } from "./model-messages.js";
import type { Filter } from "./collection-models.js";
export type ResourceValue = string | number | boolean;
export type ResourceValues = Record<string, ResourceValue>;
export type ResourceField = {
  key: string;
  label: string;
  type?: "text" | "number" | "boolean" | "password";
  required?: boolean;
  choices?: string[];
  persist?: boolean;
  validate?: (
    value: ResourceValue | undefined,
    values: ResourceValues,
  ) => string | undefined;
};
/** Pass translate to get the errors in another language. */
export function validateFields(
  fields: ResourceField[],
  values: ResourceValues,
  translate: Translate<typeof fieldErrors> = inEnglish(fieldErrors),
) {
  const errors: Record<string, string> = Object.create(null);
  for (const field of fields) {
    const value = values[field.key];
    const blank = value == null || (typeof value === "string" && !value.trim());
    if (blank && field.required) errors[field.key] = translate("required");
    else if (
      !blank &&
      typeof value !==
        (field.type === "boolean"
          ? "boolean"
          : field.type === "number"
            ? "number"
            : "string")
    )
      errors[field.key] = translate("invalidType");
    else if (typeof value === "number" && !Number.isFinite(value))
      errors[field.key] = translate("finiteNumber");
    else if (!blank && field.choices && !field.choices.includes(String(value)))
      errors[field.key] = translate("chooseAvailable");
    else {
      const error = field.validate?.(value, values);
      if (error) errors[field.key] = error;
    }
  }
  return errors;
}
/** Only explicitly opted-in, non-secret primitive fields may cross the storage boundary. */
export function draftValues(
  fields: ResourceField[],
  values: ResourceValues,
): ResourceValues {
  return Object.fromEntries(
    fields.flatMap((f) => {
      const v = values[f.key];
      return f.persist &&
        !isSensitiveField(f) &&
        ["number", "boolean", "string"].includes(typeof v)
        ? [[f.key, v]]
        : [];
    }),
  );
}
export function isSensitiveField(field: ResourceField): boolean {
  return field.type === "password" || sensitive(field.key);
}
function sensitive(key: string) {
  return /password|passphrase|secret|token|credential|private[-_ ]?key|api[-_ ]?key|authorization/i.test(
    key,
  );
}
export function maskedConfig(input: unknown, extra: string[] = []): string {
  const names = new Set(extra.map((k) => k.toLowerCase()));
  const seen = new WeakSet<object>();
  function clean(value: unknown): unknown {
    if (value === null || typeof value !== "object") return value;
    if (seen.has(value)) throw new Error("Expected a JSON tree.");
    seen.add(value);
    const result = Array.isArray(value)
      ? value.map(clean)
      : Object.fromEntries(
          Object.entries(value)
            .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
            .map(([k, v]) => [
              k,
              sensitive(k) || names.has(k.toLowerCase())
                ? "[masked]"
                : clean(v),
            ]),
        );
    seen.delete(value);
    return result;
  }
  return JSON.stringify(clean(input), null, 2) ?? "null";
}
export type DiffRow = {
  kind: "same" | "add" | "remove";
  before?: number;
  after?: number;
  text: string;
};
export function configurationDiff(
  before: unknown,
  after: unknown,
  mask: string[] = [],
): DiffRow[] {
  const a = maskedConfig(before, mask).split("\n"),
    b = maskedConfig(after, mask).split("\n");
  // Edits are usually local: skip the shared head and tail so the matrix only covers what changed.
  let head = 0,
    tailA = a.length,
    tailB = b.length;
  while (head < tailA && head < tailB && a[head] === b[head]) head++;
  while (tailA > head && tailB > head && a[tailA - 1] === b[tailB - 1]) {
    tailA--;
    tailB--;
  }
  const height = tailA - head,
    width = tailB - head;
  // Bound memory for the longest-common-subsequence matrix.
  if (height * width > 4000000)
    throw new RangeError("Select a smaller configuration section.");
  const stride = width + 1,
    grid = new Uint32Array((height + 1) * stride);
  for (let i = height - 1; i >= 0; i--)
    for (let j = width - 1; j >= 0; j--)
      grid[i * stride + j] =
        a[head + i] === b[head + j]
          ? 1 + grid[(i + 1) * stride + j + 1]
          : Math.max(grid[(i + 1) * stride + j], grid[i * stride + j + 1]);
  const rows: DiffRow[] = [];
  let i = 0,
    j = 0;
  const same = () => {
    rows.push({ kind: "same", before: i + 1, after: j + 1, text: a[i] });
    i++;
    j++;
  };
  while (i < head) same();
  while (i < tailA || j < tailB) {
    if (i < tailA && j < tailB && a[i] === b[j]) same();
    else if (
      i < tailA &&
      (j === tailB ||
        grid[(i - head + 1) * stride + j - head] >=
          grid[(i - head) * stride + j - head + 1])
    )
      rows.push({ kind: "remove", before: i + 1, text: a[i++] });
    else rows.push({ kind: "add", after: j + 1, text: b[j++] });
  }
  while (i < a.length) same();
  return rows;
}
export type ResourceNode = {
  id: string;
  label: string;
  dependsOn: string[];
  description?: string;
};
export function affectedResources(nodes: ResourceNode[], id: string) {
  const reverse = new Map<string, string[]>();
  for (const node of nodes)
    for (const dep of node.dependsOn) {
      if (!reverse.has(dep)) reverse.set(dep, []);
      reverse.get(dep)!.push(node.id);
    }
  const visited = new Set([id]);
  for (const current of visited)
    for (const dependent of reverse.get(current) ?? []) visited.add(dependent);
  visited.delete(id);
  return [...visited];
}
export type PlanChange = {
  resource: string;
  action: "create" | "replace" | "update" | "delete";
};
export type ChangePlan = {
  id: string;
  changes: PlanChange[];
  downtimeMinutes: number;
  monthlyDelta: number;
  currency: string;
};
export function summarizePlan(plan: ChangePlan) {
  const counts = { create: 0, replace: 0, update: 0, delete: 0 };
  for (const change of plan.changes) counts[change.action]++;
  return counts;
}
/** Columns by dependency depth. Members of a cycle are placed once, so any graph terminates. */
export function dependencyLevels(nodes: ResourceNode[]): Map<string, number> {
  const dependents = new Map<string, string[]>(nodes.map((n) => [n.id, []])),
    waiting = new Map<string, number>();
  for (const node of nodes) {
    let count = 0;
    for (const dep of node.dependsOn) {
      const list = dependents.get(dep);
      if (list) {
        list.push(node.id);
        count++;
      }
    }
    waiting.set(node.id, count);
  }
  const levels = new Map<string, number>(),
    queue = nodes.filter((n) => !waiting.get(n.id)).map((n) => n.id);
  for (const id of queue) levels.set(id, 0);
  const queued = new Set(queue);
  let next = 0,
    unvisited = 0;
  while (queued.size < waiting.size || next < queue.length) {
    if (next === queue.length) {
      while (queued.has(nodes[unvisited].id)) unvisited++;
      const id = nodes[unvisited].id;
      queued.add(id);
      queue.push(id);
      if (!levels.has(id)) levels.set(id, 0);
    }
    const id = queue[next++];
    for (const dependent of dependents.get(id)!) {
      if (queued.has(dependent)) continue;
      levels.set(
        dependent,
        Math.max(levels.get(dependent) ?? 0, levels.get(id)! + 1),
      );
      const left = waiting.get(dependent)! - 1;
      waiting.set(dependent, left);
      if (!left) {
        queued.add(dependent);
        queue.push(dependent);
      }
    }
  }
  return levels;
}
export type Rule = { id: string; name: string; when: Filter; action: string };
export type RuleSet = { rules: Rule[]; defaultAction: string };
/** Rules with an identical predicate and different actions can never both take effect. */
export function ruleConflicts(rules: Rule[]): Set<string> {
  const groups = new Map<string, Rule[]>();
  for (const rule of rules) {
    const key = JSON.stringify(rule.when),
      group = groups.get(key);
    if (group) group.push(rule);
    else groups.set(key, [rule]);
  }
  const conflicts = new Set<string>();
  for (const group of groups.values())
    if (group.some((r) => r.action !== group[0].action))
      for (const rule of group) conflicts.add(rule.id);
  return conflicts;
}
