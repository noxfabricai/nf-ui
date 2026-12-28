"use client";

import { useState } from "react";
import * as english from "./catalog.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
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
  return (
    <div {...rootAttributes(host, "policy-editor", "nf-box nf-stack nf-life")}>
      <div className="nf-row">
        <Button
          aria-pressed={source === null}
          onClick={() => {
            if (source === null) return;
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
          }}
        >
          {t("visual")}
        </Button>
        <Button
          aria-pressed={source !== null}
          onClick={() => {
            if (source === null) {
              setSource(JSON.stringify(draft, null, 2));
              setReview(false);
              setProblem(null);
            }
          }}
        >
          JSON
        </Button>
      </div>
      {source !== null ? (
        <textarea
          aria-label={t("source")}
          rows={10}
          spellCheck={false}
          value={source}
          onChange={(e) => {
            setSource(e.target.value);
            setReview(false);
            setProblem(null);
          }}
        />
      ) : supported ? (
        <>
          {draft.statements.map((s, i) => (
            <fieldset key={i} className="nf-stack">
              <legend>{t("statement", { number: i + 1 })}</legend>
              <label>
                {t("effect")}{" "}
                <select
                  value={s.effect}
                  onChange={(e) =>
                    update(i, {
                      effect: e.target.value as PolicyStatement["effect"],
                    })
                  }
                >
                  <option value="allow">{t("allow")}</option>
                  <option value="deny">{t("deny")}</option>
                </select>
              </label>
              <label>
                {t("actions")}{" "}
                <input
                  value={s.actions.join(",")}
                  onChange={(e) =>
                    update(i, { actions: e.target.value.split(",") })
                  }
                />
              </label>
              <label>
                {t("resources")}{" "}
                <input
                  value={s.resources.join(",")}
                  onChange={(e) =>
                    update(i, { resources: e.target.value.split(",") })
                  }
                />
              </label>
              <Button
                onClick={() => {
                  setVisual({
                    ...draft,
                    statements: draft.statements.filter((_, j) => i !== j),
                  });
                  setReview(false);
                }}
              >
                {t("remove")}
              </Button>
            </fieldset>
          ))}
          <Button
            onClick={() => {
              setVisual({
                ...draft,
                statements: [
                  ...draft.statements,
                  { effect: "deny", actions: [], resources: [] },
                ],
              });
              setReview(false);
            }}
          >
            {t("add")}
          </Button>
        </>
      ) : (
        <p>{t("openJson")}</p>
      )}
      {problem && (
        <p role="alert">
          {typeof problem === "string" ? t(problem) : problem.text}
        </p>
      )}
      {errors.length > 0 && source === null && (
        <ul>
          {errors.map((error, i) => (
            <li key={i}>{error}</li>
          ))}
        </ul>
      )}
      {wildcard && source === null && <p>{t("wildcard")}</p>}
      {review && <p role="status">{t("wildcardReview")}</p>}
      <div>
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
