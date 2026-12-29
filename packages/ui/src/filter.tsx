"use client";
import { useId, useRef, useState, useEffect } from "react";
import * as english from "./catalog.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Segmented } from "./editor-parts.js";
import { Icon, IconButton } from "./icon-button.js";
import { Field, Select, TextInput } from "./forms.js";
import { LiveMessage } from "./live-message.js";
import { usePopover } from "./popover.js";
import { Button } from "./primitives.js";
import {
  formatFilter,
  parseFilter,
  encodeView,
  decodeView,
  type CollectionView,
  type Fields,
  type Filter,
  type StorageAdapter,
} from "./collection-models.js";
import { rootAttributes, type RootProps } from "./root.js";
import { conditions } from "./shared-messages.js";

export function PredicateEditor({
  node,
  fields,
  change,
  owner,
  messages,
}: {
  node: Filter;
  fields: Fields;
  change: (value: Filter) => void;
  /** The component whose text it uses. */
  owner: "FilterBuilder" | "RulesEditor";
  messages?: MessageOverrides<"FilterBuilder" | "RulesEditor">;
}) {
  const { t } = useCopy(owner, conditions, messages);
  const blank: Filter = { field: "", operator: ":", value: "" };
  if ("children" in node)
    return (
      <fieldset className="nf-conditions">
        <legend>
          {t("match")}{" "}
          <Select
            aria-label={t("groupOperator")}
            value={node.join}
            onChange={(e) =>
              change({ ...node, join: e.target.value as "AND" | "OR" })
            }
          >
            <option value="AND">{t("and")}</option>
            <option value="OR">{t("or")}</option>
          </Select>
        </legend>
        {node.children.map((c, i) => (
          <div className="nf-condition" key={i}>
            <PredicateEditor
              node={c}
              fields={fields}
              owner={owner}
              messages={messages}
              change={(v) =>
                change({
                  ...node,
                  children: node.children.map((old, j) => (i === j ? v : old)),
                })
              }
            />
            <IconButton
              icon="remove"
              tip={t("removeCondition", { number: i + 1 })}
              label={t("removeCondition", { number: i + 1 })}
              onClick={() =>
                change({
                  ...node,
                  children: node.children.filter((_, j) => j !== i),
                })
              }
            />
          </div>
        ))}
        <div className="nf-row">
          <Button
            size="small"
            onClick={() =>
              change({ ...node, children: [...node.children, blank] })
            }
          >
            {t("addCondition")}
          </Button>
          <Button
            size="small"
            onClick={() =>
              change({
                ...node,
                children: [...node.children, { join: "OR", children: [blank] }],
              })
            }
          >
            {t("addGroup")}
          </Button>
        </div>
      </fieldset>
    );
  return (
    <div className="nf-condition-fields">
      <Select
        aria-label={t("field")}
        value={node.field}
        onChange={(e) =>
          change({ ...node, field: e.target.value, operator: ":" })
        }
      >
        <option value="">{t("anyField")}</option>
        {Object.keys(fields).map((k) => (
          <option key={k}>{k}</option>
        ))}
      </Select>
      <Select
        aria-label={t("operator")}
        value={node.operator}
        onChange={(e) =>
          change({ ...node, operator: e.target.value as typeof node.operator })
        }
      >
        {(fields[node.field] === "number"
          ? ["=", "!=", "<", ">", "<=", ">=", ":"]
          : node.field
            ? [":", "=", "!="]
            : [":"]
        ).map((o) => (
          <option key={o}>{o}</option>
        ))}
      </Select>
      <TextInput
        aria-label={t("value")}
        value={node.value}
        onChange={(e) => change({ ...node, value: e.target.value })}
      />
    </div>
  );
}
export type FilterBuilderProps = RootProps & {
  fields: Fields;
  query: string;
  onApply: (query: string, tree: Filter) => void;
  messages?: MessageOverrides<"FilterBuilder">;
};
export function FilterBuilder({
  fields,
  query,
  onApply,
  messages,
  ...host
}: FilterBuilderProps) {
  const { t, describe } = useCopy(
    "FilterBuilder",
    english.FilterBuilder,
    messages,
  );
  const [draft, set] = useState(query),
    [tree, edit] = useState<Filter | null>(null),
    [error, report] = useState<unknown>(null);
  const id = useId();
  const root = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null),
    removed = useRef<number | null>(null);
  useEffect(() => {
    set(query);
    edit(null);
    report(null);
  }, [query]);
  const applied = appliedParts(query, fields);
  useEffect(() => {
    // The button of the last chip is gone, and the focus with it.
    const index = removed.current;
    removed.current = null;
    const active = document.activeElement;
    if (index === null || (active && active !== document.body)) return;
    const chips =
      root.current!.querySelectorAll<HTMLElement>(".nf-chip-value > button");
    (chips[Math.min(index, chips.length - 1)] ?? input.current)?.focus();
  }, [query]);
  function validate(visual = false) {
    const text = tree ? formatFilter(tree) : draft;
    try {
      const parsed = parseFilter(text, fields);
      report(null);
      if (visual)
        edit(
          "children" in parsed ? parsed : { join: "AND", children: [parsed] },
        );
      else onApply(text, parsed);
    } catch (e) {
      report(e);
    }
  }
  function remove(index: number) {
    const children = applied.filter((_, i) => i !== index);
    const text = formatFilter(
      children.length === 1 ? children[0] : { join: "AND", children },
    );
    removed.current = index;
    onApply(text, parseFilter(text, fields));
  }
  const prefix = draft.match(/[\w.-]*$/)?.[0] || "";
  return (
    <div
      {...rootAttributes(host, "filter-builder", "nf-box nf-editor nf-filter")}
      ref={root}
    >
      <Segmented
        value={tree ? "visual" : "query"}
        options={[
          { value: "query", label: t("query") },
          { value: "visual", label: t("visual") },
        ]}
        onChange={(mode) => {
          if (mode === "visual") return validate(true);
          if (tree) set(formatFilter(tree));
          edit(null);
          report(null);
        }}
      />
      {tree ? (
        <div
          className="nf-stack"
          onKeyDown={(e) => {
            if (
              e.key !== "Enter" ||
              e.nativeEvent.isComposing ||
              !(e.target instanceof HTMLInputElement)
            )
              return;
            e.preventDefault();
            validate();
          }}
        >
          <PredicateEditor
            fields={fields}
            node={tree}
            change={(next) => {
              edit(next);
              report(null);
            }}
            owner="FilterBuilder"
            messages={messages}
          />
          {!!error && (
            <div className="nf-field-error" role="alert">
              {describe(error)}
            </div>
          )}
        </div>
      ) : (
        <Field
          label={t("filterQuery")}
          hint={t("syntax")}
          error={error ? describe(error) : undefined}
        >
          <TextInput
            ref={input}
            className="nf-filter-query"
            list={id}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={draft}
            onChange={(e) => {
              set(e.target.value);
              report(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                validate();
              }
            }}
          />
          <datalist id={id}>
            {Object.keys(fields)
              .filter((k) => k.startsWith(prefix))
              .map((k) => (
                <option
                  key={k}
                  value={draft.slice(0, draft.length - prefix.length) + k + ":"}
                />
              ))}
          </datalist>
        </Field>
      )}
      <div className="nf-panel-foot">
        {applied.length > 0 && (
          <div role="group" aria-label={t("applied")} className="nf-applied">
            {applied.map((part, i) => (
              <span className="nf-chip-value" key={i}>
                <span>{partLabel(part)}</span>
                <button
                  type="button"
                  aria-label={t("removeFilter", { filter: partLabel(part) })}
                  onClick={() => remove(i)}
                >
                  <Icon name="remove" />
                </button>
              </span>
            ))}
          </div>
        )}
        <Button
          onClick={() => {
            set("");
            edit(null);
            report(null);
            onApply("", parseFilter("", fields));
          }}
        >
          {t("clear")}
        </Button>
        <Button tone="primary" onClick={() => validate()}>
          {t("apply")}
        </Button>
      </div>
    </div>
  );
}
/** The conditions that can be removed one by one. An OR counts as one. */
function appliedParts(query: string, fields: Fields): Filter[] {
  try {
    const tree = parseFilter(query, fields);
    return "children" in tree && (tree.join === "AND" || !tree.children.length)
      ? tree.children
      : [tree];
  } catch {
    return [];
  }
}
const partLabel = (part: Filter) =>
  "children" in part
    ? formatFilter(part)
    : part.field
      ? part.field +
        (part.operator === ":" ? ": " : ` ${part.operator} `) +
        part.value
      : part.value;
export type SavedViewsProps = RootProps & {
  storage: StorageAdapter;
  storageKey: string;
  current: CollectionView;
  available: string[];
  onApply: (view: CollectionView, name: string) => void;
  messages?: MessageOverrides<"SavedViews">;
};
export function SavedViews({
  storage,
  storageKey,
  current,
  available,
  onApply,
  messages,
  ...host
}: SavedViewsProps) {
  const { t } = useCopy("SavedViews", english.SavedViews, messages);
  const id = useId();
  const root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    panel = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null);
  const [views, save] = useState<Record<string, string>>({}),
    [open, setOpen] = useState(false),
    [task, setTask] = useState<{ mode: "rename" | "remove"; view: string }>(),
    [name, setName] = useState(""),
    [saved, setSaved] = useState(""),
    [error, setError] = useState<"" | "uniqueName" | "saveFailed">("");
  const [blocked, block] = useState(true);
  useEffect(() => {
    block(true);
    reset();
    save({});
    try {
      const raw = JSON.parse(storage.getItem(storageKey) || "{}");
      if (
        !raw ||
        Array.isArray(raw) ||
        typeof raw !== "object" ||
        Object.values(raw).some((v) => typeof v !== "string")
      )
        throw Error();
      save(raw);
      block(false);
    } catch {}
  }, [storage, storageKey]);
  usePopover(open, root, panel, () => setOpen(false));
  // The control in use is gone when a task starts or ends.
  const wasBusy = useRef(false);
  useEffect(() => {
    if (!task && !wasBusy.current) return;
    wasBusy.current = !!task;
    if (!open) return;
    if (task?.mode === "remove")
      panel.current?.querySelector<HTMLElement>(".nf-views-form button")?.focus();
    else input.current?.focus();
  }, [task]);
  function reset() {
    setTask(undefined);
    setName("");
    setSaved("");
    setError("");
  }
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  function update() {
    const key = name.trim(),
      next = { ...views };
    if (task?.mode === "rename" && key === task.view) return reset();
    if (task?.mode !== "remove" && (!key || key in views))
      return setError("uniqueName");
    if (task) delete next[task.view];
    if (task?.mode !== "remove")
      next[key] = task ? views[task.view] : encodeView(current);
    try {
      storage.setItem(storageKey, JSON.stringify(next));
      save(next);
      reset();
      if (task?.mode !== "remove") setSaved(key);
    } catch {
      setError("saveFailed");
    }
  }
  const now = encodeView(current);
  const names = Object.keys(views);
  const active = names.find((view) => views[view] === now);
  const cancel = <Button onClick={reset}>{t("cancel")}</Button>;
  return (
    <div
      {...rootAttributes(host, "saved-views", "nf-views")}
      ref={root}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
    >
      <Button
        ref={trigger}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        iconEnd={<Icon name="more" />}
        onClick={() => {
          reset();
          setOpen(!open);
        }}
      >
        <span>
          {t("label")}
          {active !== undefined && (
            <span className="nf-views-current"> · {active}</span>
          )}
        </span>
      </Button>
      {open && (
        <div
          ref={panel}
          id={id}
          role="group"
          aria-label={t("label")}
          className="nf-box nf-views-panel"
        >
          {blocked ? (
            <div role="alert">{t("loadFailed")}</div>
          ) : names.length ? (
            <ul className="nf-views-list">
              {names.map((view) => (
                <li key={view} data-current={view === active || undefined}>
                  <button
                    type="button"
                    aria-current={view === active || undefined}
                    onClick={() => {
                      close();
                      onApply(decodeView(views[view], current, available), view);
                    }}
                  >
                    <span>{view}</span>
                    {view === active && <Icon name="check" />}
                  </button>
                  <IconButton
                    icon="edit"
                    tip={t("rename")}
                    label={t("renameView", { name: view })}
                    onClick={() => {
                      reset();
                      setTask({ mode: "rename", view });
                      setName(view);
                    }}
                  />
                  <IconButton
                    icon="remove"
                    tip={t("remove")}
                    label={t("removeView", { name: view })}
                    onClick={() => {
                      reset();
                      setTask({ mode: "remove", view });
                    }}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="nf-views-none">{t("none")}</p>
          )}
          <div className="nf-views-form">
            {task?.mode === "remove" ? (
              <>
                <div>{t("confirmRemove", { name: task.view })}</div>
                {error && (
                  <div className="nf-field-error" role="alert">
                    {t(error)}
                  </div>
                )}
                <div className="nf-views-actions">
                  {cancel}
                  <Button tone="danger" onClick={update}>
                    {t("remove")}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <Field
                  label={t("name")}
                  error={error ? t(error) : undefined}
                  disabled={blocked}
                >
                  <TextInput
                    ref={input}
                    autoComplete="off"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setError("");
                    }}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" || e.nativeEvent.isComposing)
                        return;
                      e.preventDefault();
                      update();
                    }}
                  />
                </Field>
                <div className="nf-views-actions">
                  {task && cancel}
                  <Button tone="primary" disabled={blocked} onClick={update}>
                    {t(task ? "rename" : "save")}
                  </Button>
                </div>
              </>
            )}
          </div>
          <LiveMessage className="nf-visually-hidden">
            {saved && t("saved", { name: saved })}
          </LiveMessage>
        </div>
      )}
    </div>
  );
}
