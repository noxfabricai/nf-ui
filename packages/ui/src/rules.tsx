"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import * as english from "./catalog.js";
import { LiveMessage } from "./live-message.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { IconButton } from "./icon-button.js";
import { keepFocus } from "./focus.js";
import { Field, Select, TextArea, TextInput } from "./forms.js";
import { EmptyState } from "./layout.js";
import { Button, StatusIndicator } from "./primitives.js";
import { PredicateEditor } from "./filter.js";
import { ruleConflicts, type Rule, type RuleSet } from "./lifecycle-models.js";
import type { Fields } from "./collection-models.js";
import { rootAttributes, type RootProps } from "./root.js";

export type RuleResult = { matched: string[]; action: string };
export type RulesEditorProps = RootProps & {
  fields: Fields;
  actions: string[];
  value: RuleSet;
  onChange: (value: RuleSet) => void;
  createRule: () => Rule;
  evaluate: (
    sample: string,
    rules: RuleSet,
  ) => RuleResult | Promise<RuleResult>;
  messages?: MessageOverrides<"RulesEditor">;
};

export function RulesEditor({
  fields,
  actions,
  value,
  onChange,
  createRule,
  evaluate,
  messages,
  ...host
}: RulesEditorProps) {
  const { t, describe } = useCopy("RulesEditor", english.RulesEditor, messages);
  const root = useRef<HTMLDivElement>(null),
    submit = useRef<HTMLButtonElement>(null),
    focus = useRef<string | null>(null),
    run = useRef(0);
  const id = useId();
  const [sample, setSample] = useState("");
  const [result, setResult] = useState<RuleResult>();
  const [error, setError] = useState<unknown>(null);
  const [running, setRunning] = useState(false);
  const conflicts = useMemo(() => ruleConflicts(value.rules), [value.rules]);
  // A result describes one rule set and sample. Drop it, and any pending run, when either changes.
  useEffect(() => {
    run.current++;
    setResult(undefined);
    setError(null);
    setRunning(false);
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
    setError(null);
    setRunning(true);
    try {
      const next = await evaluate(sample, value);
      if (current === run.current) setResult(next);
    } catch (e) {
      if (current !== run.current) return;
      setResult(undefined);
      setError(e ?? true);
    } finally {
      if (current === run.current) setRunning(false);
    }
  }
  // Matching rules that disagree with each other, as reported by the host evaluator.
  const matched = new Set(result?.matched);
  const overlapping =
    new Set(value.rules.filter((r) => matched.has(r.id)).map((r) => r.action))
      .size > 1;
  const update = (rules: Rule[]) => onChange({ ...value, rules });
  const options = actions.map((a) => <option key={a}>{a}</option>);
  const names = value.rules.flatMap((rule, i) =>
    matched.has(rule.id) ? [rule.name || t("rule", { number: i + 1 })] : [],
  );
  return (
    <div
      ref={root}
      {...rootAttributes(host, "rules-editor", "nf-box nf-editor nf-life")}
    >
      {!value.rules.length && (
        <EmptyState
          className="nf-editor-empty"
          title={t("empty")}
          description={t("emptyHint")}
        />
      )}
      <ol className="nf-rules">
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
          const name = rule.name || t("rule", { number: i + 1 });
          return (
            <li key={rule.id} aria-label={name}>
              <div className="nf-editor-head">
                <TextInput
                  data-rule-focus={rule.id}
                  aria-label={t("ruleName", { number: i + 1 })}
                  placeholder={t("rule", { number: i + 1 })}
                  value={rule.name}
                  onChange={(e) => set({ name: e.target.value })}
                />
                {conflicts.has(rule.id) && (
                  <StatusIndicator status="warning">
                    {t("conflict")}
                  </StatusIndicator>
                )}
                {matched.has(rule.id) && (
                  <StatusIndicator status={overlapping ? "warning" : "info"}>
                    {t(overlapping ? "overlapping" : "matched")}
                  </StatusIndicator>
                )}
                <div className="nf-tools">
                  <IconButton
                    icon="up"
                    tip={t("up")}
                    label={t("moveUp", { rule: name })}
                    disabled={!i}
                    onClick={() => move(i - 1)}
                  />
                  <IconButton
                    icon="down"
                    tip={t("down")}
                    label={t("moveDown", { rule: name })}
                    disabled={i === value.rules.length - 1}
                    onClick={() => move(i + 1)}
                  />
                  <IconButton
                    icon="remove"
                    tip={t("remove")}
                    label={t("removeRule", { rule: name })}
                    onClick={() => {
                      const rest = value.rules.filter((r) => r !== rule);
                      focus.current =
                        rest[Math.min(i, rest.length - 1)]?.id ?? "";
                      update(rest);
                    }}
                  />
                </div>
              </div>
              <div className="nf-clause">
                <span>{t("if")}</span>
                <div className="nf-stack">
                  <PredicateEditor
                    fields={fields}
                    node={rule.when}
                    change={(when) => set({ when })}
                    owner="RulesEditor"
                    messages={messages}
                  />
                  {!("children" in rule.when) && (
                    <div>
                      <Button
                        size="small"
                        onClick={() =>
                          set({ when: { join: "AND", children: [rule.when] } })
                        }
                      >
                        {t("groupConditions")}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
              <div className="nf-clause">
                <span>{t("then")}</span>
                <Select
                  aria-label={t("actionFor", { rule: name })}
                  value={rule.action}
                  onChange={(e) => set({ action: e.target.value })}
                >
                  {options}
                </Select>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="nf-editor-head">
        <Button
          data-rule-focus=""
          onClick={() => {
            const rule = createRule();
            focus.current = rule.id;
            update([...value.rules, rule]);
          }}
        >
          {t("add")}
        </Button>
        <div className="nf-row">
          <span className="nf-supporting">{t("otherwise")}</span>
          <Select
            aria-label={t("defaultAction")}
            value={value.defaultAction}
            onChange={(e) =>
              onChange({ ...value, defaultAction: e.target.value })
            }
          >
            {options}
          </Select>
        </div>
      </div>
      <div className="nf-rule-test">
        <Field label={t("sample")}>
          <TextArea
            code
            rows={4}
            value={sample}
            spellCheck={false}
            onChange={(e) => setSample(e.target.value)}
          />
        </Field>
        <div className="nf-field" role="group" aria-labelledby={id}>
          <span className="nf-field-label" id={id}>
            {t("resultLabel")}
          </span>
          <div className="nf-result">
            <LiveMessage>
              {result && (
                <>
                  <strong>{t("result", { action: result.action })}</strong>
                  <div className="nf-supporting">
                    {names.length
                      ? t("matchedRules", { rules: names.join(", ") })
                      : t("noMatch")}
                  </div>
                </>
              )}
            </LiveMessage>
            {!!error && (
              <div role="alert" className="nf-field-error">
                {error instanceof Error ? describe(error) : t("failed")}
              </div>
            )}
            {!result && !error && (
              <span className="nf-supporting">{t("resultHint")}</span>
            )}
          </div>
        </div>
        <div>
          <Button
            ref={submit}
            isLoading={running}
            onClick={() =>
              keepFocus(root.current, test, () => submit.current)
            }
          >
            {t("evaluate")}
          </Button>
        </div>
      </div>
    </div>
  );
}
