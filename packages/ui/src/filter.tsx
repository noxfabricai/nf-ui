"use client";
import { useId, useState, useEffect } from "react";
import * as english from "./catalog.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { IconButton } from "./editor-parts.js";
import { Select, TextInput } from "./forms.js";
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
  useEffect(() => {
    set(query);
    edit(null);
    report(null);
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
  const prefix = draft.match(/[\w.-]*$/)?.[0] || "";
  return (
    <div {...rootAttributes(host, "filter-builder", "nf-box nf-stack")}>
      <div className="nf-row">
        <Button
          aria-pressed={!tree}
          onClick={() => {
            if (tree) set(formatFilter(tree));
            edit(null);
          }}
        >
          {t("query")}
        </Button>
        <Button aria-pressed={!!tree} onClick={() => !tree && validate(true)}>
          {t("visual")}
        </Button>
      </div>
      {tree ? (
        <PredicateEditor
          fields={fields}
          node={tree}
          change={edit}
          owner="FilterBuilder"
          messages={messages}
        />
      ) : (
        <>
          <input
            aria-label={t("filterQuery")}
            list={id}
            value={draft}
            onChange={(e) => set(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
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
        </>
      )}
      {!!error && <span role="alert">{describe(error)}</span>}
      <div className="nf-row">
        <Button tone="primary" onClick={() => validate()}>
          {t("apply")}
        </Button>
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
      </div>
    </div>
  );
}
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
  const [views, save] = useState<Record<string, string>>({}),
    [name, setName] = useState(""),
    [selected, setSelected] = useState(""),
    [error, setError] = useState<
      "" | "loadFailed" | "uniqueName" | "saveFailed"
    >("");
  const [blocked, block] = useState(true);
  useEffect(() => {
    block(true);
    setSelected("");
    setName("");
    save({});
    setError("");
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
    } catch {
      setError("loadFailed");
    }
  }, [storage, storageKey]);
  function update(mode: "new" | "rename" | "delete") {
    const key = name.trim(),
      next = { ...views };
    if (mode !== "delete" && (!key || key in views))
      return setError("uniqueName");
    if (mode !== "new") delete next[selected];
    if (mode !== "delete")
      next[key] = mode === "new" ? encodeView(current) : views[selected];
    try {
      storage.setItem(storageKey, JSON.stringify(next));
      save(next);
      setSelected("");
      setName("");
      setError("");
    } catch {
      setError("saveFailed");
    }
  }
  return (
    <div {...rootAttributes(host, "saved-views", "nf-box nf-stack")}>
      <select
        aria-label={t("label")}
        value={selected}
        onChange={(e) => {
          setSelected(e.target.value);
          setName(e.target.value);
        }}
      >
        <option value="">{t("newView")}</option>
        {Object.keys(views).map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
      <input
        aria-label={t("name")}
        placeholder={t("name")}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <div className="nf-row">
        <Button disabled={blocked} onClick={() => update("new")}>
          {t("save")}
        </Button>
        {selected && (
          <>
            <Button
              onClick={() =>
                onApply(
                  decodeView(views[selected], current, available),
                  selected,
                )
              }
            >
              {t("apply")}
            </Button>
            <Button onClick={() => update("rename")}>{t("rename")}</Button>
            <Button tone="danger" onClick={() => update("delete")}>
              {t("remove")}
            </Button>
          </>
        )}
      </div>
      {error && <span role="alert">{t(error)}</span>}
    </div>
  );
}
