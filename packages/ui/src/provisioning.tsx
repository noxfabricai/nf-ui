"use client";
import { useState, useRef, useEffect, useId, type ReactNode } from "react";
import { Button } from "./primitives.js";
import { Checkbox, Field, Select, TextInput } from "./forms.js";
import { DescriptionList } from "./layout.js";
import {
  draftValues,
  isSensitiveField,
  validateFields,
  type ResourceField,
  type ResourceValues,
} from "./lifecycle-models.js";
import type { StorageAdapter } from "./models.js";

export function FieldInputs({
  fields,
  values,
  errors,
  onChange,
}: {
  fields: ResourceField[];
  values: ResourceValues;
  errors: Record<string, string>;
  onChange: (values: ResourceValues) => void;
}) {
  return (
    <div className="nf-fields">
      {fields.map((f) => {
        // A cleared number input removes the key, so hosts never receive "" for a numeric field.
        const set = (value: string | boolean | number) => {
          const next = { ...values, [f.key]: value };
          if (f.type === "number" && value === "") delete next[f.key];
          onChange(next);
        };
        if (f.type === "boolean")
          return (
            <Checkbox
              key={f.key}
              label={f.label}
              error={errors[f.key]}
              required={f.required}
              checked={values[f.key] === true}
              onChange={(e) => set(e.target.checked)}
            />
          );
        return (
          <Field
            key={f.key}
            label={f.label}
            error={errors[f.key]}
            required={f.required}
          >
            {f.choices ? (
              <Select
                value={String(values[f.key] ?? "")}
                onChange={(e) => set(e.target.value)}
              >
                <option value="">Choose…</option>
                {f.choices.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            ) : (
              <TextInput
                type={f.type || "text"}
                value={String(values[f.key] ?? "")}
                onChange={(e) =>
                  set(
                    f.type === "number" && e.target.value !== ""
                      ? e.target.valueAsNumber
                      : e.target.value,
                  )
                }
              />
            )}
          </Field>
        );
      })}
    </div>
  );
}
export type WizardStep = {
  id: string;
  title: string;
  fields: ResourceField[];
  when?: (values: ResourceValues) => boolean;
};
export type ResourceWizardProps = {
  steps: WizardStep[];
  initial?: ResourceValues;
  draft?: { storage: StorageAdapter; key: string; version: number };
  estimate: (values: ResourceValues) => ReactNode;
  onCreate: (values: ResourceValues) => Promise<void>;
};
export function ResourceWizard(props: ResourceWizardProps) {
  return (
    <Wizard
      key={JSON.stringify([props.draft?.key, props.draft?.version])}
      {...props}
    />
  );
}
function Wizard({
  steps,
  initial = {},
  draft,
  estimate,
  onCreate,
}: ResourceWizardProps) {
  const [values, setValues] = useState(initial),
    [step, setStep] = useState(0),
    [validate, setValidate] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [created, setCreated] = useState(false);
  const lock = useRef(false),
    restored = useRef(false);
  const all = steps.flatMap((s) => s.fields);
  useEffect(() => {
    if (!draft || restored.current) return;
    restored.current = true;
    try {
      const raw = draft.storage.getItem(draft.key);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.version !== draft.version) {
        setMessage("Draft version changed. Starting a new draft.");
        return;
      }
      if (saved.values) {
        setValues({ ...initial, ...draftValues(all, saved.values) });
        setMessage("Draft restored. Re-enter sensitive fields.");
      }
    } catch {
      setMessage("Could not restore draft.");
    }
  }, [draft]);
  const visible = steps.filter((s) => !s.when || s.when(values));
  const index = Math.min(step, visible.length),
    current = visible[index];
  const fields = visible.flatMap((s) => s.fields);
  const active = Object.fromEntries(
    fields
      .filter((f) => Object.prototype.hasOwnProperty.call(values, f.key))
      .map((f) => [f.key, values[f.key]]),
  ) as ResourceValues;
  const errors = validateFields(current?.fields ?? fields, active);
  function save() {
    if (!draft) return;
    try {
      draft.storage.setItem(
        draft.key,
        JSON.stringify({
          version: draft.version,
          values: draftValues(all, values),
        }),
      );
      setMessage("Draft saved without sensitive fields.");
    } catch {
      setMessage("Draft could not be saved.");
    }
  }
  async function next() {
    if (lock.current) return;
    if (Object.keys(errors).length) {
      if (!current)
        setStep(visible.findIndex((s) => s.fields.some((f) => errors[f.key])));
      setValidate(true);
      return;
    }
    setValidate(false);
    setMessage("");
    if (current) {
      setStep(index + 1);
      return;
    }
    lock.current = true;
    setBusy(true);
    try {
      await onCreate(active);
      setCreated(true);
      try {
        if (draft)
          draft.storage.setItem(
            draft.key,
            JSON.stringify({ version: draft.version, values: null }),
          );
      } catch {
        setMessage("Created, but the stored draft could not be cleared.");
      }
    } catch {
      lock.current = false;
      setMessage("Creation failed. Review your settings and retry.");
    } finally {
      setBusy(false);
    }
  }
  if (!visible.length) return <div role="status">No available steps</div>;
  return (
    <div className="nf-box nf-stack nf-life">
      <ol className="nf-row nf-steps">
        {[...visible.map((s) => s.title), "Review"].map((name, i) => (
          <li key={i} aria-current={i === index ? "step" : undefined}>
            {i + 1}. {name}
          </li>
        ))}
      </ol>
      {created ? (
        <strong role="status">Resource created</strong>
      ) : (
        <>
          {current ? (
            <FieldInputs
              fields={current.fields}
              values={values}
              onChange={(v) => {
                setValues(v);
                setMessage("");
              }}
              errors={validate ? errors : {}}
            />
          ) : (
            <>
              <DescriptionList
                items={fields.map((f) => ({
                  id: f.key,
                  term: f.label,
                  description: isSensitiveField(f)
                    ? "••••••"
                    : String(active[f.key] ?? "—"),
                }))}
              />
              <strong>Estimated cost · {estimate(active)}</strong>
            </>
          )}
          <div className="nf-row">
            <Button
              disabled={busy || index === 0}
              onClick={() => {
                setStep(index - 1);
                setValidate(false);
                setMessage("");
              }}
            >
              Back
            </Button>
            {draft && (
              <Button disabled={busy} onClick={save}>
                Save draft
              </Button>
            )}
            <Button tone="primary" isLoading={busy} onClick={next}>
              {current ? "Continue" : "Create resource"}
            </Button>
          </div>
        </>
      )}
      {message && <div role="status">{message}</div>}
    </div>
  );
}

export type KeyValueEntry = {
  id: string;
  key: string;
  value: string;
  masked?: boolean;
};
export type KeyValueEditorProps = {
  rows: KeyValueEntry[];
  onChange: (rows: KeyValueEntry[]) => void;
  newRow: () => KeyValueEntry;
  duplicates?: "allow" | "exact" | "ignore-case";
  validate?: (entry: KeyValueEntry) => string | undefined;
};
export function KeyValueEditor({
  rows,
  onChange,
  newRow,
  duplicates = "exact",
  validate,
}: KeyValueEditorProps) {
  const root = useRef<HTMLDivElement>(null),
    focus = useRef<number | null>(null),
    errorId = useId();
  useEffect(() => {
    if (focus.current !== null) {
      const targets =
        root.current?.querySelectorAll<HTMLElement>("[data-entry-focus]");
      targets?.[focus.current]?.focus();
      focus.current = null;
    }
  }, [rows]);
  const normalize = (k: string) =>
    duplicates === "ignore-case" ? k.toLowerCase() : k;
  const counts = new Map<string, number>();
  for (const row of rows)
    counts.set(normalize(row.key), (counts.get(normalize(row.key)) || 0) + 1);
  return (
    <div ref={root} className="nf-box nf-stack nf-life">
      {rows.map((r, i) => {
        const error =
          validate?.(r) ||
          (duplicates !== "allow" && r.key && counts.get(normalize(r.key))! > 1
            ? "Duplicate key"
            : "");
        function update(patch: Partial<KeyValueEntry>) {
          onChange(rows.map((x) => (x.id === r.id ? { ...x, ...patch } : x)));
        }
        function move(to: number) {
          const next = rows.slice();
          next.splice(i, 1);
          next.splice(to, 0, r);
          focus.current = to;
          onChange(next);
        }
        return (
          <div key={r.id}>
            <div className="nf-row">
              <TextInput
                data-entry-focus
                aria-label={"Key " + (i + 1)}
                aria-invalid={!!error}
                aria-describedby={error ? errorId + "-" + i : undefined}
                value={r.key}
                onChange={(e) => update({ key: e.target.value })}
              />
              <TextInput
                type={r.masked ? "password" : "text"}
                aria-label={"Value " + (i + 1)}
                value={r.value}
                onChange={(e) => update({ value: e.target.value })}
              />
              <Button
                aria-label={
                  (r.masked ? "Reveal value " : "Mask value ") + (i + 1)
                }
                onClick={() => update({ masked: !r.masked })}
              >
                {r.masked ? "Reveal" : "Mask"}
              </Button>
              <Button
                aria-label={"Move up " + (i + 1)}
                disabled={!i}
                onClick={() => move(i - 1)}
              >
                ↑
              </Button>
              <Button
                aria-label={"Move down " + (i + 1)}
                disabled={i === rows.length - 1}
                onClick={() => move(i + 1)}
              >
                ↓
              </Button>
              <Button
                aria-label={"Remove row " + (i + 1)}
                onClick={() => {
                  focus.current = Math.min(i, Math.max(0, rows.length - 2));
                  onChange(rows.filter((x) => x.id !== r.id));
                }}
              >
                Remove
              </Button>
            </div>
            {error && (
              <span role="alert" id={errorId + "-" + i}>
                {error}
              </span>
            )}
          </div>
        );
      })}
      <div>
        <button
          type="button"
          className="nf-button"
          data-entry-focus
          onClick={() => {
            focus.current = rows.length;
            onChange([...rows, newRow()]);
          }}
        >
          Add entry
        </button>
      </div>
    </div>
  );
}
