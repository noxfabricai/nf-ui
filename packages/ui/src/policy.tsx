"use client";

import { useEffect, useId, useRef, useState } from "react";
import * as english from "./catalog.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { ChipInput, CodeArea, Segmented } from "./editor-parts.js";
import { Field, Select } from "./forms.js";
import { jsonErrorPosition, lineAndColumn } from "./json-position.js";
import { EmptyState, Notice } from "./layout.js";
import { Button } from "./primitives.js";
import { rootAttributes, type RootProps } from "./root.js";
export type PolicyStatement = {
  effect: "allow" | "deny";
  actions: string[];
  resources: string[];
  [key: string]: unknown;
};
export type PolicyDocument = {
  statements: PolicyStatement[];
  [key: string]: unknown;
};
export type PolicyEditorProps = RootProps & {
  value: PolicyDocument;
  onChange: (value: PolicyDocument) => void;
  validate?: (value: PolicyDocument) => string[];
  messages?: MessageOverrides<"PolicyEditor">;
};
type Problem = "incomplete" | "syntax" | "unsupported" | "emptyValues";

function strings(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((x) => typeof x === "string" && !!x.trim())
  );
}
function check(value: unknown): value is PolicyDocument {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    "statements" in value &&
    Array.isArray(value.statements) &&
    value.statements.every(
      (s) =>
        s &&
        typeof s === "object" &&
        !Array.isArray(s) &&
        ["allow", "deny"].includes(s.effect) &&
        strings(s.actions) &&
        strings(s.resources),
    )
  );
}
export function PolicyEditor({
  value,
  onChange,
  validate,
  messages,
  ...host
}: PolicyEditorProps) {
  const { t } = useCopy("PolicyEditor", english.PolicyEditor, messages);
  const [source, setSource] = useState<string | null>(null);
  // Issues from the host come with their text.
  const [problem, setProblem] = useState<Problem | { text: string } | null>(
    null,
  );
  const [review, setReview] = useState(false);
  const [visual, setVisual] = useState<PolicyDocument | null>(null);
  const id = useId();
  const root = useRef<HTMLDivElement>(null),
    focus = useRef("");
  useEffect(() => {
    if (!focus.current) return;
    root.current?.querySelector<HTMLElement>(focus.current)?.focus();
    focus.current = "";
  });
  const text = JSON.stringify(value, null, 2);
  const draft = visual ?? value;
  const supported = draft.statements.every((s) =>
    Object.keys(s).every((k) => ["effect", "actions", "resources"].includes(k)),
  );
  const wildcard = draft.statements.some(
    (s) =>
      s.effect === "allow" &&
      [...s.actions, ...s.resources].some((x) => x.includes("*")),
  );
  const errors = validate?.(draft) ?? [];
  function publish(next: PolicyDocument) {
    if (!check(next)) {
      setProblem("incomplete");
      return false;
    }
    const issues = validate?.(next) ?? [];
    if (issues.length) {
      setProblem({ text: issues.join(" ") });
      return false;
    }
    setProblem(null);
    onChange(next);
    return true;
  }
  function parse() {
    try {
      const parsed: unknown = JSON.parse(source ?? text);
      if (!check(parsed)) {
        setProblem("incomplete");
        return null;
      }
      return parsed;
    } catch {
      setProblem("syntax");
      return null;
    }
  }
  function update(index: number, patch: Partial<PolicyStatement>) {
    setVisual({
      ...draft,
      statements: draft.statements.map((s, i) =>
        i === index ? { ...s, ...patch } : s,
      ),
    });
    setReview(false);
  }
  const line =
    problem === "syntax" && source !== null
      ? lineAndColumn(source, jsonErrorPosition(source)).line
      : 1;
  function change(statements: PolicyStatement[]) {
    setVisual({ ...draft, statements });
    setReview(false);
  }
  function show(mode: "visual" | "json") {
    if (mode === "json") {
      setSource(JSON.stringify(draft, null, 2));
      setReview(false);
      setProblem(null);
      return;
    }
    const next = parse();
    if (!next) return;
    if (
      next.statements.some((s) =>
        Object.keys(s).some(
          (k) => !["effect", "actions", "resources"].includes(k),
        ),
      )
    ) {
      setProblem("unsupported");
      return;
    }
    setVisual(next);
    setSource(null);
    setProblem(null);
    setReview(false);
  }
  return (
    <div
      {...rootAttributes(host, "policy-editor", "nf-box nf-editor nf-life")}
      ref={root}
    >
      <div className="nf-editor-head">
        <Segmented
          value={source === null ? "visual" : "json"}
          options={[
            { value: "visual", label: t("visual") },
            { value: "json", label: "JSON" },
          ]}
          onChange={show}
        />
      </div>
      {source !== null ? (
        <CodeArea
          aria-label={t("source")}
          value={source}
          errorLines={problem === "syntax" ? [line] : undefined}
          aria-describedby={problem ? id : undefined}
          onChange={(e) => {
            setSource(e.target.value);
            setReview(false);
            setProblem(null);
          }}
        />
      ) : supported ? (
        <>
          {draft.statements.map((s, i) => (
            <div
              key={i}
              role="group"
              aria-labelledby={id + "-" + i}
              className="nf-statement"
            >
              <div className="nf-editor-head">
                <strong id={id + "-" + i}>
                  {t("statement", { number: i + 1 })}
                </strong>
                <Button
                  size="small"
                  data-remove={i}
                  onClick={() => {
                    const rest = draft.statements.filter((_, j) => i !== j);
                    focus.current = rest.length
                      ? `[data-remove="${Math.min(i, rest.length - 1)}"]`
                      : "[data-add]";
                    setProblem(null);
                    change(rest);
                  }}
                >
                  {t("remove")}
                </Button>
              </div>
              <div className="nf-statement-fields">
                <Field label={t("effect")}>
                  <Select
                    data-effect={i}
                    value={s.effect}
                    onChange={(e) =>
                      update(i, {
                        effect: e.target.value as PolicyStatement["effect"],
                      })
                    }
                  >
                    <option value="allow">{t("allow")}</option>
                    <option value="deny">{t("deny")}</option>
                  </Select>
                </Field>
                {(["actions", "resources"] as const).map((key) => (
                  <Field
                    key={key}
                    label={t(key)}
                    hint={t("addHint")}
                    error={
                      problem === "emptyValues" && !strings(s[key])
                        ? t("emptyValues")
                        : undefined
                    }
                  >
                    <ChipInput
                      values={s[key].filter((x) => x.trim())}
                      onChange={(values) => update(i, { [key]: values })}
                      removeLabel={(value) => t("removeValue", { value })}
                    />
                  </Field>
                ))}
              </div>
            </div>
          ))}
          {!draft.statements.length && (
            <EmptyState
              className="nf-editor-empty"
              title={t("empty")}
              description={t("emptyHint")}
            />
          )}
          <div>
            <Button
              data-add
              onClick={() => {
                focus.current = `[data-effect="${draft.statements.length}"]`;
                change([
                  ...draft.statements,
                  { effect: "deny", actions: [], resources: [] },
                ]);
              }}
            >
              {t("add")}
            </Button>
          </div>
        </>
      ) : (
        <Notice>{t("openJson")}</Notice>
      )}
      {problem && problem !== "emptyValues" && (
        <div role="alert" className="nf-field-error" id={id}>
          {typeof problem === "string" ? t(problem, { line }) : problem.text}
        </div>
      )}
      {errors.length > 0 && source === null && (
        <Notice tone="danger">
          <ul>
            {errors.map((error, i) => (
              <li key={i}>{error}</li>
            ))}
          </ul>
        </Notice>
      )}
      {wildcard && source === null && (
        <Notice tone="warning">{t("wildcard")}</Notice>
      )}
      {review && (
        <Notice tone="warning" role="status">
          {t("wildcardReview")}
        </Notice>
      )}
      <div className="nf-panel-foot">
        <Button
          tone="primary"
          disabled={source === null && !supported}
          onClick={() => {
            const next = source === null ? draft : parse();
            if (!next) return;
            const normalized = {
              ...next,
              statements: next.statements.map((s) => ({
                ...s,
                actions: s.actions.map((x) => x.trim()),
                resources: s.resources.map((x) => x.trim()),
              })),
            };
            if (!check(normalized)) {
              setProblem("emptyValues");
              focus.current = "[aria-invalid=true]";
              return;
            }
            if (
              !review &&
              normalized.statements.some(
                (s) =>
                  s.effect === "allow" &&
                  [...s.actions, ...s.resources].some((x) => x.includes("*")),
              )
            ) {
              setReview(true);
              return;
            }
            if (publish(normalized)) {
              setReview(false);
              if (source === null) setVisual(null);
            }
          }}
        >
          {t(review ? "confirmWildcard" : "apply")}
        </Button>
      </div>
    </div>
  );
}
