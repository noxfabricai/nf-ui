"use client";
import { useId, useState, useEffect } from "react";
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
} from "./models.js";

export function PredicateEditor({
  node,
  fields,
  change,
}: {
  node: Filter;
  fields: Fields;
  change: (value: Filter) => void;
}) {
  const blank: Filter = { field: "", operator: ":", value: "" };
  if ("children" in node)
    return (
      <fieldset className="nf-stack">
        <legend>
          Match{" "}
          <select
            aria-label="Group operator"
            value={node.join}
            onChange={(e) =>
              change({ ...node, join: e.target.value as "AND" | "OR" })
            }
          >
            <option>AND</option>
            <option>OR</option>
          </select>
        </legend>
        {node.children.map((c, i) => (
          <div className="nf-row" key={i}>
            <PredicateEditor
              node={c}
              fields={fields}
              change={(v) =>
                change({
                  ...node,
                  children: node.children.map((old, j) => (i === j ? v : old)),
                })
              }
            />
            <Button
              aria-label={"Remove condition " + (i + 1)}
              onClick={() =>
                change({
                  ...node,
                  children: node.children.filter((_, j) => j !== i),
                })
              }
            >
              ×
            </Button>
          </div>
        ))}
        <div className="nf-row">
          <Button
            onClick={() =>
              change({ ...node, children: [...node.children, blank] })
            }
          >
            Add condition
          </Button>
          <Button
            onClick={() =>
              change({
                ...node,
                children: [...node.children, { join: "OR", children: [blank] }],
              })
            }
          >
            Add group
          </Button>
        </div>
      </fieldset>
    );
  return (
    <>
      <select
        aria-label="Field"
        value={node.field}
        onChange={(e) =>
          change({ ...node, field: e.target.value, operator: ":" })
        }
      >
        <option value="">Any field</option>
        {Object.keys(fields).map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
      <select
        aria-label="Operator"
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
      </select>
      <input
        aria-label="Value"
        value={node.value}
        onChange={(e) => change({ ...node, value: e.target.value })}
      />
    </>
  );
}
export type FilterBuilderProps = {
  fields: Fields;
  query: string;
  onApply: (query: string, tree: Filter) => void;
};
export function FilterBuilder({ fields, query, onApply }: FilterBuilderProps) {
  const [draft, set] = useState(query),
    [tree, edit] = useState<Filter | null>(null),
    [error, report] = useState("");
  const id = useId();
  useEffect(() => {
    set(query);
    edit(null);
    report("");
  }, [query]);
  function validate(visual = false) {
    const text = tree ? formatFilter(tree) : draft;
    try {
      const parsed = parseFilter(text, fields);
      report("");
      if (visual)
        edit(
          "children" in parsed ? parsed : { join: "AND", children: [parsed] },
        );
      else onApply(text, parsed);
    } catch (e) {
      report((e as Error).message);
    }
  }
  const prefix = draft.match(/[\w.-]*$/)?.[0] || "";
  return (
    <div className="nf-box nf-stack">
      <div className="nf-row">
        <Button
          aria-pressed={!tree}
          onClick={() => {
            if (tree) set(formatFilter(tree));
            edit(null);
          }}
        >
          Query
        </Button>
        <Button aria-pressed={!!tree} onClick={() => !tree && validate(true)}>
          Visual
        </Button>
      </div>
      {tree ? (
        <PredicateEditor fields={fields} node={tree} change={edit} />
      ) : (
        <>
          <input
            aria-label="Filter query"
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
      {error && <span role="alert">{error}</span>}
      <div className="nf-row">
        <Button tone="primary" onClick={() => validate()}>
          Apply filter
        </Button>
        <Button
          onClick={() => {
            set("");
            edit(null);
            report("");
            onApply("", parseFilter("", fields));
          }}
        >
          Clear filters
        </Button>
      </div>
    </div>
  );
}
export type SavedViewsProps = {
  storage: StorageAdapter;
  storageKey: string;
  current: CollectionView;
  available: string[];
  onApply: (view: CollectionView, name: string) => void;
};
export function SavedViews({
  storage,
  storageKey,
  current,
  available,
  onApply,
}: SavedViewsProps) {
  const [views, save] = useState<Record<string, string>>({}),
    [name, setName] = useState(""),
    [selected, setSelected] = useState(""),
    [error, setError] = useState("");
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
      setError("Cannot load saved views. Check storage access.");
    }
  }, [storage, storageKey]);
  function update(mode: "new" | "rename" | "delete") {
    const key = name.trim(),
      next = { ...views };
    if (mode !== "delete" && (!key || key in views))
      return setError("Enter a unique view name.");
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
      setError("Unable to save views. Check storage access.");
    }
  }
  return (
    <div className="nf-box nf-stack">
      <select
        aria-label="Saved views"
        value={selected}
        onChange={(e) => {
          setSelected(e.target.value);
          setName(e.target.value);
        }}
      >
        <option value="">New view</option>
        {Object.keys(views).map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
      <input
        aria-label="View name"
        placeholder="View name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <div className="nf-row">
        <Button disabled={blocked} onClick={() => update("new")}>
          Save view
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
              Apply view
            </Button>
            <Button onClick={() => update("rename")}>Rename</Button>
            <Button tone="danger" onClick={() => update("delete")}>
              Remove
            </Button>
          </>
        )}
      </div>
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
