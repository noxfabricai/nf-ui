"use client";

import { useState } from "react";
import { Button } from "./primitives.js";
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
export type PolicyEditorProps = {
  value: PolicyDocument;
  onChange: (value: PolicyDocument) => void;
  validate?: (value: PolicyDocument) => string[];
};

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
export function PolicyEditor({ value, onChange, validate }: PolicyEditorProps) {
  const [source, setSource] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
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
      setProblem("Each statement requires an effect, actions and resources.");
      return false;
    }
    const issues = validate?.(next) ?? [];
    if (issues.length) {
      setProblem(issues.join(" "));
      return false;
    }
    setProblem("");
    onChange(next);
    return true;
  }
  function parse() {
    try {
      const parsed: unknown = JSON.parse(source ?? text);
      if (!check(parsed)) {
        setProblem("Each statement requires an effect, actions and resources.");
        return null;
      }
      return parsed;
    } catch {
      setProblem("Check JSON syntax.");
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
    <div className="nf-box nf-stack nf-life">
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
              setProblem(
                "This policy contains clauses that require JSON mode.",
              );
              return;
            }
            setVisual(next);
            setSource(null);
            setProblem("");
            setReview(false);
          }}
        >
          Visual
        </Button>
        <Button
          aria-pressed={source !== null}
          onClick={() => {
            if (source === null) {
              setSource(JSON.stringify(draft, null, 2));
              setReview(false);
              setProblem("");
            }
          }}
        >
          JSON
        </Button>
      </div>
      {source !== null ? (
        <textarea
          aria-label="Policy JSON"
          rows={10}
          spellCheck={false}
          value={source}
          onChange={(e) => {
            setSource(e.target.value);
            setReview(false);
            setProblem("");
          }}
        />
      ) : supported ? (
        <>
          {draft.statements.map((s, i) => (
            <fieldset key={i} className="nf-stack">
              <legend>Statement {i + 1}</legend>
              <label>
                Effect{" "}
                <select
                  value={s.effect}
                  onChange={(e) =>
                    update(i, {
                      effect: e.target.value as PolicyStatement["effect"],
                    })
                  }
                >
                  <option>allow</option>
                  <option>deny</option>
                </select>
              </label>
              <label>
                Actions (comma separated){" "}
                <input
                  value={s.actions.join(",")}
                  onChange={(e) =>
                    update(i, { actions: e.target.value.split(",") })
                  }
                />
              </label>
              <label>
                Resources (comma separated){" "}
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
                Remove statement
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
            Add statement
          </Button>
        </>
      ) : (
        <p>Open JSON to edit clauses that require JSON mode.</p>
      )}
      {problem && <p role="alert">{problem}</p>}
      {errors.length > 0 && source === null && (
        <ul>
          {errors.map((error, i) => (
            <li key={i}>{error}</li>
          ))}
        </ul>
      )}
      {wildcard && source === null && (
        <p>
          Wildcard grant · Review the actions and resources this rule can match.
        </p>
      )}
      {review && (
        <p role="status">
          This policy contains wildcard grants. Review their scope before
          applying.
        </p>
      )}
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
              setProblem("Actions and resources cannot be empty.");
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
          {review ? "Confirm wildcard grants" : "Apply policy"}
        </Button>
      </div>
    </div>
  );
}
