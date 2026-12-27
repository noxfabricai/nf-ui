"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, StatusIndicator } from "./primitives.js";
import { PredicateEditor } from "./filter.js";
import { ruleConflicts, type Rule, type RuleSet } from "./lifecycle-models.js";
import type { Fields } from "./models.js";

export type RuleResult = { matched: string[]; action: string };
export type RulesEditorProps = {
  fields: Fields;
  actions: string[];
  value: RuleSet;
  onChange: (value: RuleSet) => void;
  newRule: () => Rule;
  evaluate: (
    sample: string,
    rules: RuleSet,
  ) => RuleResult | Promise<RuleResult>;
};

export function RulesEditor({
  fields,
  actions,
  value,
  onChange,
  newRule,
  evaluate,
}: RulesEditorProps) {
  const root = useRef<HTMLDivElement>(null),
    focus = useRef<string | null>(null),
    run = useRef(0);
  const [sample, setSample] = useState("");
  const [result, setResult] = useState<RuleResult>();
  const [error, setError] = useState("");
  const conflicts = useMemo(() => ruleConflicts(value.rules), [value.rules]);
  // A result describes one rule set and sample. Drop it, and any pending run, when either changes.
  useEffect(() => {
    run.current++;
    setResult(undefined);
    setError("");
  }, [value, sample]);
  useEffect(() => {
    if (focus.current === null) return;
    root.current
      ?.querySelector<HTMLElement>(`[data-rule-focus="${focus.current}"]`)
      ?.focus();
    focus.current = null;
  }, [value.rules]);
  async function test() {
    const current = ++run.current;
    setError("");
    try {
      const next = await evaluate(sample, value);
      if (current === run.current) setResult(next);
    } catch (e) {
      if (current !== run.current) return;
      setResult(undefined);
      setError(
        e instanceof Error ? e.message : "Could not evaluate the input.",
      );
    }
  }
  // Matching rules that disagree with each other, as reported by the host evaluator.
  const matched = new Set(result?.matched);
  const overlapping =
    new Set(value.rules.filter((r) => matched.has(r.id)).map((r) => r.action))
      .size > 1;
  const update = (rules: Rule[]) => onChange({ ...value, rules });
  const options = actions.map((a) => <option key={a}>{a}</option>);
  return (
    <div ref={root} className="nf-box nf-stack nf-life">
      <ol className="nf-stack nf-rules">
        {value.rules.map((rule, i) => {
          const set = (patch: Partial<Rule>) =>
            update(
              value.rules.map((r) => (r === rule ? { ...rule, ...patch } : r)),
            );
          const move = (to: number) => {
            const next = value.rules.slice();
            next.splice(i, 1);
            next.splice(to, 0, rule);
            focus.current = rule.id;
            update(next);
          };
          const name = rule.name || `Rule ${i + 1}`;
          return (
            <li key={rule.id} className="nf-stack" aria-label={name}>
              <div className="nf-row">
                <input
                  data-rule-focus={rule.id}
                  aria-label={`Rule ${i + 1} name`}
                  value={rule.name}
                  onChange={(e) => set({ name: e.target.value })}
                />
                <Button
                  aria-label={"Move up " + name}
                  disabled={!i}
                  onClick={() => move(i - 1)}
                >
                  ↑
                </Button>
                <Button
                  aria-label={"Move down " + name}
                  disabled={i === value.rules.length - 1}
                  onClick={() => move(i + 1)}
                >
                  ↓
                </Button>
                <Button
                  aria-label={"Remove " + name}
                  onClick={() => {
                    const rest = value.rules.filter((r) => r !== rule);
                    focus.current =
                      rest[Math.min(i, rest.length - 1)]?.id ?? "";
                    update(rest);
                  }}
                >
                  Remove
                </Button>
                {conflicts.has(rule.id) && (
                  <StatusIndicator status="warning">Conflict</StatusIndicator>
                )}
                {matched.has(rule.id) && (
                  <StatusIndicator status={overlapping ? "warning" : "info"}>
                    {overlapping ? "Overlapping match" : "Matched"}
                  </StatusIndicator>
                )}
              </div>
              <div className="nf-row">
                <PredicateEditor
                  fields={fields}
                  node={rule.when}
                  change={(when) => set({ when })}
                />
                {!("children" in rule.when) && (
                  <Button
                    onClick={() =>
                      set({ when: { join: "AND", children: [rule.when] } })
                    }
                  >
                    Group conditions
                  </Button>
                )}
              </div>
              <label>
                Then{" "}
                <select
                  aria-label={"Action for " + name}
                  value={rule.action}
                  onChange={(e) => set({ action: e.target.value })}
                >
                  {options}
                </select>
              </label>
            </li>
          );
        })}
      </ol>
      <div className="nf-row">
        <button
          type="button"
          className="nf-button"
          data-rule-focus=""
          onClick={() => {
            const rule = newRule();
            focus.current = rule.id;
            update([...value.rules, rule]);
          }}
        >
          Add rule
        </button>
        <label>
          Otherwise{" "}
          <select
            aria-label="Default action"
            value={value.defaultAction}
            onChange={(e) =>
              onChange({ ...value, defaultAction: e.target.value })
            }
          >
            {options}
          </select>
        </label>
      </div>
      <textarea
        aria-label="Sample input"
        rows={3}
        value={sample}
        spellCheck={false}
        onChange={(e) => setSample(e.target.value)}
      />
      <div className="nf-row">
        <Button onClick={test}>Evaluate sample</Button>
        <span role="status">{result && "Action · " + result.action}</span>
      </div>
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
