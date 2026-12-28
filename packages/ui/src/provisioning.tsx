"use client";
import { useState, useRef, useEffect, useId, type ReactNode } from "react";
import * as english from "./catalog.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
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
import type { StorageAdapter } from "./collection-models.js";
import { rootAttributes, type RootProps } from "./root.js";

export function FieldInputs({
  fields,
  values,
  errors,
  onChange,
  choose,
}: {
  fields: ResourceField[];
  values: ResourceValues;
  errors: Record<string, string>;
  onChange: (values: ResourceValues) => void;
  /** Text of the empty option in a select. */
  choose: string;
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
                <option value="">{choose}</option>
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
export type ResourceWizardProps = RootProps & {
  steps: WizardStep[];
  initial?: ResourceValues;
  draft?: { storage: StorageAdapter; key: string; version: number };
  estimate?: (values: ResourceValues) => ReactNode;
  onCreate: (values: ResourceValues) => Promise<void>;
  messages?: MessageOverrides<"ResourceWizard">;
};
export function ResourceWizard(props: ResourceWizardProps) {
  return (
    <Wizard
      key={JSON.stringify([props.draft?.key, props.draft?.version])}
      {...props}
    />
  );
}
type WizardMessage =
  | ""
  | "draftVersion"
  | "draftRestored"
  | "draftUnreadable"
  | "draftSaved"
  | "draftFailed"
  | "draftNotCleared"
  | "failed";
function Wizard({
  steps,
  initial = {},
  draft,
  estimate,
  onCreate,
  messages,
  ...host
}: ResourceWizardProps) {
  const { t } = useCopy("ResourceWizard", english.ResourceWizard, messages);
  const [values, setValues] = useState(initial),
    [step, setStep] = useState(0),
    [validate, setValidate] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState<WizardMessage>(""),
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
        setMessage("draftVersion");
        return;
      }
      if (saved.values) {
        setValues({ ...initial, ...draftValues(all, saved.values) });
        setMessage("draftRestored");
      }
    } catch {
      setMessage("draftUnreadable");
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
  const errors = validateFields(current?.fields ?? fields, active, t);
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
      setMessage("draftSaved");
    } catch {
      setMessage("draftFailed");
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
        setMessage("draftNotCleared");
      }
    } catch {
      lock.current = false;
      setMessage("failed");
    } finally {
      setBusy(false);
    }
  }
  if (!visible.length)
    return (
      <div {...rootAttributes(host, "resource-wizard")} role="status">
        {t("noSteps")}
      </div>
    );
  return (
    <div {...rootAttributes(host, "resource-wizard", "nf-box nf-stack nf-life")}>
      <ol className="nf-row nf-steps">
        {[...visible.map((s) => s.title), t("review")].map((name, i) => (
          <li key={i} aria-current={i === index ? "step" : undefined}>
            {i + 1}. {name}
          </li>
        ))}
      </ol>
      {created ? (
        <strong role="status">{t("created")}</strong>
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
              choose={t("choose")}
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
              {estimate && (
                <strong>{t("estimatedCost")} · {estimate(active)}</strong>
              )}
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
              {t("back")}
            </Button>
            {draft && (
              <Button disabled={busy} onClick={save}>
                {t("saveDraft")}
              </Button>
            )}
            <Button tone="primary" isLoading={busy} onClick={next}>
              {t(current ? "continue" : "create")}
            </Button>
          </div>
        </>
      )}
      {message && <div role="status">{t(message)}</div>}
    </div>
  );
}

export type KeyValueEntry = {
  id: string;
  key: string;
  value: string;
  masked?: boolean;
};
export type KeyValueEditorProps = RootProps & {
  rows: KeyValueEntry[];
  onChange: (rows: KeyValueEntry[]) => void;
  newRow: () => KeyValueEntry;
  duplicates?: "allow" | "exact" | "ignore-case";
  validate?: (entry: KeyValueEntry) => string | undefined;
  messages?: MessageOverrides<"KeyValueEditor">;
};
export function KeyValueEditor({
  rows,
  onChange,
  newRow,
  duplicates = "exact",
  validate,
  messages,
  ...host
}: KeyValueEditorProps) {
  const { t } = useCopy("KeyValueEditor", english.KeyValueEditor, messages);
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
    <div
      ref={root}
      {...rootAttributes(host, "key-value-editor", "nf-box nf-stack nf-life")}
    >
      {rows.map((r, i) => {
        const error =
          validate?.(r) ||
          (duplicates !== "allow" && r.key && counts.get(normalize(r.key))! > 1
            ? t("duplicate")
            : "");
        const row = { number: i + 1 };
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
                aria-label={t("key", row)}
                aria-invalid={!!error}
                aria-describedby={error ? errorId + "-" + i : undefined}
                value={r.key}
                onChange={(e) => update({ key: e.target.value })}
              />
              <TextInput
                type={r.masked ? "password" : "text"}
                aria-label={t("value", row)}
                value={r.value}
                onChange={(e) => update({ value: e.target.value })}
              />
              <Button
                aria-label={t(r.masked ? "revealValue" : "maskValue", row)}
                onClick={() => update({ masked: !r.masked })}
              >
                {t(r.masked ? "reveal" : "mask")}
              </Button>
              <Button
                aria-label={t("moveUp", row)}
                disabled={!i}
                onClick={() => move(i - 1)}
              >
                ↑
              </Button>
              <Button
                aria-label={t("moveDown", row)}
                disabled={i === rows.length - 1}
                onClick={() => move(i + 1)}
              >
                ↓
              </Button>
              <Button
                aria-label={t("removeRow", row)}
                onClick={() => {
                  focus.current = Math.min(i, Math.max(0, rows.length - 2));
                  onChange(rows.filter((x) => x.id !== r.id));
                }}
              >
                {t("remove")}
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
          {t("add")}
        </button>
      </div>
    </div>
  );
}
