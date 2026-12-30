"use client";
import { useState, useRef, useEffect, useId, type ReactNode } from "react";
import * as english from "./catalog.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Icon, IconButton } from "./icon-button.js";
import { keepFocus } from "./focus.js";
import { LiveMessage } from "./live-message.js";
import { Button } from "./primitives.js";
import { Checkbox, Field, Select, TextInput } from "./forms.js";
import { DescriptionList, EmptyState, Notice } from "./layout.js";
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
  defaultValue?: ResourceValues;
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
  defaultValue = {},
  draft,
  estimate,
  onCreate,
  messages,
  ...host
}: ResourceWizardProps) {
  const { t } = useCopy("ResourceWizard", english.ResourceWizard, messages);
  const [values, setValues] = useState(defaultValue),
    [step, setStep] = useState(0),
    [validate, setValidate] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState<WizardMessage>(""),
    [created, setCreated] = useState(false);
  const lock = useRef(false),
    restored = useRef(false),
    root = useRef<HTMLDivElement>(null),
    panel = useRef<HTMLDivElement>(null),
    submit = useRef<HTMLButtonElement>(null),
    move = useRef<"" | "panel" | "error">("");
  // A new step replaces the control in use, so the focus goes to the step.
  useEffect(() => {
    const target =
      move.current === "error"
        ? panel.current?.querySelector<HTMLElement>("[aria-invalid=true]")
        : move.current && panel.current;
    move.current = "";
    if (target) target.focus();
  });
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
        setValues({ ...defaultValue, ...draftValues(all, saved.values) });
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
      move.current = "error";
      return;
    }
    setValidate(false);
    setMessage("");
    if (current) {
      setStep(index + 1);
      move.current = "panel";
      return;
    }
    lock.current = true;
    setBusy(true);
    await keepFocus(
      root.current,
      async () => {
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
      },
      () => submit.current ?? panel.current,
    );
  }
  if (!visible.length)
    return (
      <div {...rootAttributes(host, "resource-wizard")} role="status">
        {t("noSteps")}
      </div>
    );
  const titles = [...visible.map((s) => s.title), t("review")];
  const position = created ? titles.length : index;
  return (
    <div
      {...rootAttributes(host, "resource-wizard", "nf-box nf-editor nf-life")}
      ref={root}
      onKeyDown={(e) => {
        const target = e.target as HTMLInputElement;
        if (
          e.key !== "Enter" ||
          e.nativeEvent.isComposing ||
          target.tagName !== "INPUT" ||
          target.type === "checkbox" ||
          !panel.current?.contains(target)
        )
          return;
        e.preventDefault();
        void next();
      }}
    >
      <ol className="nf-steps">
        {titles.map((name, i) => (
          <li
            key={i}
            aria-current={i === position ? "step" : undefined}
            data-done={i < position || undefined}
          >
            <span className="nf-step-mark" aria-hidden="true">
              {i < position ? <Icon name="check" /> : i + 1}
            </span>
            <span>
              {name}
              {i !== position && (
                <span className="nf-visually-hidden">
                  {" "}
                  {t(i < position ? "done" : "upcoming")}
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
      <div
        ref={panel}
        tabIndex={-1}
        role="group"
        aria-label={created ? t("created") : titles[index]}
        className="nf-stack nf-step"
      >
        {created ? (
          <Notice role="status" tone="success">
            {t("created")}
          </Notice>
        ) : current ? (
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
                  : typeof active[f.key] === "boolean"
                    ? t(active[f.key] ? "yes" : "no")
                    : String(active[f.key] ?? "—"),
              }))}
            />
            {estimate && (
              <div className="nf-total">
                <span>{t("estimatedCost")}</span>
                <strong>{estimate(active)}</strong>
              </div>
            )}
          </>
        )}
      </div>
      {message === "failed" ? (
        <Notice role="alert" tone="danger">
          {t(message)}
        </Notice>
      ) : (
        <LiveMessage className="nf-supporting nf-editor-message">
          {message && t(message)}
        </LiveMessage>
      )}
      {!created && (
        <div className="nf-panel-foot">
          <Button
            className="nf-spacer"
            disabled={busy || index === 0}
            onClick={() => {
              setStep(index - 1);
              setValidate(false);
              setMessage("");
              move.current = "panel";
            }}
          >
            {t("back")}
          </Button>
          {draft && (
            <Button disabled={busy} onClick={save}>
              {t("saveDraft")}
            </Button>
          )}
          <Button
            ref={submit}
            tone="primary"
            isLoading={busy}
            onClick={next}
          >
            {t(current ? "continue" : "create")}
          </Button>
        </div>
      )}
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
  value: KeyValueEntry[];
  onChange: (value: KeyValueEntry[]) => void;
  createRow: () => KeyValueEntry;
  duplicates?: "allow" | "exact" | "ignore-case";
  validate?: (entry: KeyValueEntry) => string | undefined;
  messages?: MessageOverrides<"KeyValueEditor">;
};
export function KeyValueEditor({
  value: rows,
  onChange,
  createRow,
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
      {...rootAttributes(host, "key-value-editor", "nf-box nf-editor nf-life")}
    >
      {rows.length ? (
        <div className="nf-entries">
          {/* The fields have names of their own, with the row number. */}
          <div className="nf-entries-head" aria-hidden="true">
            <span>{t("keyHeading")}</span>
            <span>{t("valueHeading")}</span>
          </div>
          {rows.map((r, i) => {
            const error =
              validate?.(r) ||
              (duplicates !== "allow" &&
              r.key &&
              counts.get(normalize(r.key))! > 1
                ? t("duplicate")
                : "");
            const row = { number: i + 1 };
            function update(patch: Partial<KeyValueEntry>) {
              onChange(
                rows.map((x) => (x.id === r.id ? { ...x, ...patch } : x)),
              );
            }
            function move(to: number) {
              const next = rows.slice();
              next.splice(i, 1);
              next.splice(to, 0, r);
              focus.current = to;
              onChange(next);
            }
            return (
              <div key={r.id} className="nf-entry">
                <TextInput
                  data-entry-focus
                  autoComplete="off"
                  spellCheck={false}
                  aria-label={t("key", row)}
                  aria-invalid={!!error}
                  aria-describedby={error ? errorId + "-" + i : undefined}
                  value={r.key}
                  onChange={(e) => update({ key: e.target.value })}
                />
                <TextInput
                  type={r.masked ? "password" : "text"}
                  autoComplete="off"
                  spellCheck={false}
                  aria-label={t("value", row)}
                  value={r.value}
                  onChange={(e) => update({ value: e.target.value })}
                />
                <div className="nf-tools">
                  <IconButton
                    icon={r.masked ? "show" : "hide"}
                    tip={t(r.masked ? "reveal" : "mask")}
                    label={t(r.masked ? "revealValue" : "maskValue", row)}
                    onClick={() => update({ masked: !r.masked })}
                  />
                  <IconButton
                    icon="up"
                    tip={t("up")}
                    label={t("moveUp", row)}
                    disabled={!i}
                    onClick={() => move(i - 1)}
                  />
                  <IconButton
                    icon="down"
                    tip={t("down")}
                    label={t("moveDown", row)}
                    disabled={i === rows.length - 1}
                    onClick={() => move(i + 1)}
                  />
                  <IconButton
                    icon="remove"
                    tip={t("remove")}
                    label={t("removeRow", row)}
                    onClick={() => {
                      focus.current = Math.min(i, Math.max(0, rows.length - 2));
                      onChange(rows.filter((x) => x.id !== r.id));
                    }}
                  />
                </div>
                {error && (
                  <div
                    role="alert"
                    className="nf-field-error"
                    id={errorId + "-" + i}
                  >
                    {error}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          className="nf-editor-empty"
          title={t("empty")}
          description={t("emptyHint")}
        />
      )}
      <div>
        <Button
          data-entry-focus
          onClick={() => {
            focus.current = rows.length;
            onChange([...rows, createRow()]);
          }}
        >
          {t("add")}
        </Button>
      </div>
    </div>
  );
}
