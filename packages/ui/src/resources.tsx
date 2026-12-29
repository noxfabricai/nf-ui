"use client";
import { useEffect, useState, useRef, type KeyboardEvent } from "react";
import * as english from "./catalog.js";
import { isPlainClick, LinkButton, type LinkComponent } from "./links.js";
import { LiveMessage } from "./live-message.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button } from "./primitives.js";
import { rootAttributes, type RootProps } from "./root.js";
import { search as searchCopy } from "./shared-messages.js";
export type Resource = { id: string; label: string; scope: string };
type Page = { items: Resource[]; more: boolean };
export type ResourcePickerProps = RootProps & {
  scope: string;
  multiple?: boolean;
  value: Resource[];
  onChange: (items: Resource[]) => void;
  search: (
    scope: string,
    query: string,
    page: number,
    signal: AbortSignal,
  ) => Promise<Page>;
  messages?: MessageOverrides<"ResourcePicker">;
};
function useResults<T>(
  key: string,
  load: (signal: AbortSignal) => Promise<T>,
  owner: "ResourcePicker" | "CommandPalette",
  messages?: MessageOverrides<"ResourcePicker" | "CommandPalette">,
) {
  const { t } = useCopy(owner, searchCopy, messages);
  const [result, setResult] = useState<{
    key: string;
    data?: T;
    error?: boolean;
  }>();
  const [attempt, setAttempt] = useState(0),
    latest = useRef(load);
  useEffect(() => {
    latest.current = load;
  });
  useEffect(() => {
    const abort = new AbortController();
    setResult(undefined);
    Promise.resolve()
      .then(() => latest.current(abort.signal))
      .then(
        (data) => {
          if (!abort.signal.aborted) setResult({ key, data });
        },
        () => {
          if (!abort.signal.aborted) setResult({ key, error: true });
        },
      );
    return () => abort.abort();
  }, [key, attempt]);
  return {
    data: result?.key === key ? result.data : undefined,
    notice:
      result?.key !== key ? (
        <span role="status">{t("loading")}</span>
      ) : result.error ? (
        <span role="alert">
          {t("searchFailed")}{" "}
          <Button onClick={() => setAttempt((a) => a + 1)}>{t("retry")}</Button>
        </span>
      ) : null,
  };
}
export function ResourcePicker(props: ResourcePickerProps) {
  return <ScopedPicker key={props.scope} {...props} />;
}
function ScopedPicker({
  scope,
  value,
  onChange,
  search,
  multiple,
  messages,
  ...host
}: ResourcePickerProps) {
  const { t, number } = useCopy(
    "ResourcePicker",
    english.ResourcePicker,
    messages,
  );
  const [query, setQuery] = useState(""),
    [page, setPage] = useState(1);
  const { data, notice } = useResults(
    JSON.stringify([query, page]),
    (s) => search(scope, query, page, s),
    "ResourcePicker",
    messages,
  );
  const invalid = value.filter((v) => v.scope !== scope);
  return (
    <div {...rootAttributes(host, "resource-picker", "nf-box nf-stack")}>
      <input
        type="search"
        aria-label={t("find")}
        placeholder={t("placeholder", { scope })}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setPage(1);
        }}
      />
      {invalid.length > 0 && (
        <div role="alert">
          {t("outsideScope")}{" "}
          {invalid.map((v) => v.label + " · " + v.scope).join(", ")}{" "}
          <Button
            onClick={() => onChange(value.filter((v) => v.scope === scope))}
          >
            {t("removeInvalid")}
          </Button>
        </div>
      )}
      {notice}
      {data?.items.length === 0 && t("empty")}
      {data?.items.map((r) => {
        const same = (v: Resource) => v.id === r.id && v.scope === r.scope;
        return (
          <label key={JSON.stringify([r.scope, r.id])}>
            <input
              type={multiple ? "checkbox" : "radio"}
              checked={value.some(same)}
              disabled={scope !== r.scope}
              onChange={() =>
                onChange(
                  !multiple
                    ? [r]
                    : value.some(same)
                      ? value.filter((v) => !same(v))
                      : [...value, r],
                )
              }
            />{" "}
            {r.label} · {r.scope}
          </label>
        );
      })}
      <div className="nf-row">
        <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
          {t("previous")}
        </Button>
        {number(page)}
        <Button disabled={!data?.more} onClick={() => setPage(page + 1)}>
          {t("next")}
        </Button>
      </div>
    </div>
  );
}

export type TreeNode = { id: string; label: string; branch?: boolean };
export type ResourceTreeProps = RootProps & {
  roots: TreeNode[];
  load: (id: string, signal: AbortSignal) => Promise<TreeNode[]>;
  value: string[];
  onChange: (ids: string[]) => void;
  revision?: string | number;
  messages?: MessageOverrides<"ResourceTree">;
};
export function ResourceTree({
  roots,
  load,
  value,
  onChange,
  revision,
  messages,
  ...host
}: ResourceTreeProps) {
  const { t } = useCopy("ResourceTree", english.ResourceTree, messages);
  const [expanded, setExpanded] = useState<string[]>([]),
    [branches, setBranches] = useState<Record<string, TreeNode[] | null>>({}),
    [focus, setFocus] = useState(""),
    anchor = useRef(""),
    root = useRef<HTMLDivElement>(null);
  const requests = useRef(new Map<string, AbortController>());
  function fetchBranch(id: string) {
    requests.current.get(id)?.abort();
    const ctrl = new AbortController();
    requests.current.set(id, ctrl);
    setBranches((old) => {
      const copy = { ...old };
      delete copy[id];
      return copy;
    });
    Promise.resolve()
      .then(() => load(id, ctrl.signal))
      .then(
        (rows) => {
          if (!ctrl.signal.aborted)
            setBranches((old) => ({ ...old, [id]: rows }));
        },
        () => {
          if (!ctrl.signal.aborted)
            setBranches((old) => ({ ...old, [id]: null }));
        },
      );
  }
  useEffect(() => {
    expanded.forEach(fetchBranch);
    return () => {
      requests.current.forEach((c) => c.abort());
      requests.current.clear();
    };
  }, [revision]);
  // Sets keep each row cheap when a tree has thousands of them.
  const opened = new Set(expanded),
    chosen = new Set(value);
  type Entry = TreeNode & {
    level: number;
    parent: string;
    position: number;
    siblings: number;
  };
  const rows: Entry[] = [];
  function flatten(nodes: TreeNode[], level = 1, parent = "") {
    for (const [i, n] of nodes.entries()) {
      rows.push({
        ...n,
        level,
        parent,
        position: i + 1,
        siblings: nodes.length,
      });
      const children = branches[n.id];
      if (opened.has(n.id) && Array.isArray(children))
        flatten(children, level + 1, n.id);
    }
  }
  flatten(roots);
  const tabStop = rows.some((x) => x.id === focus) ? focus : rows[0]?.id;
  function toggle(id: string) {
    if (expanded.includes(id)) {
      const closing = new Set([id]);
      for (const item of rows)
        if (closing.has(item.parent)) closing.add(item.id);
      closing.forEach((key) => requests.current.get(key)?.abort());
      setExpanded(expanded.filter((x) => !closing.has(x)));
    } else {
      setExpanded([...expanded, id]);
      fetchBranch(id);
    }
  }
  function select(index: number, range: boolean) {
    const id = rows[index].id,
      from = rows.findIndex((r) => r.id === anchor.current);
    if (range && from >= 0)
      onChange(
        rows
          .slice(Math.min(index, from), Math.max(index, from) + 1)
          .map((r) => r.id),
      );
    else {
      anchor.current = id;
      onChange(
        value.includes(id) ? value.filter((x) => x !== id) : [...value, id],
      );
    }
  }
  function key(e: KeyboardEvent, i: number) {
    const r = rows[i],
      open = expanded.includes(r.id);
    let target = i;
    switch (e.key) {
      case "Home":
        target = 0;
        break;
      case "End":
        target = rows.length - 1;
        break;
      case "ArrowDown":
        target++;
        break;
      case "ArrowUp":
        target--;
        break;
      case "ArrowRight":
        if (r.branch && !open) toggle(r.id);
        else if (rows[i + 1]?.parent === r.id) target++;
        break;
      case "ArrowLeft":
        if (open) toggle(r.id);
        else target = rows.findIndex((x) => x.id === r.parent);
        break;
      case "Enter":
        if (open && branches[r.id] === null) fetchBranch(r.id);
        else if (r.branch) toggle(r.id);
        else select(i, e.shiftKey);
        break;
      case " ":
        select(i, e.shiftKey);
        break;
      default:
        return;
    }
    e.preventDefault();
    if (target !== i && rows[target]) {
      if (e.shiftKey) {
        if (!anchor.current) anchor.current = r.id;
        select(target, true);
      }
      root.current
        ?.querySelectorAll<HTMLElement>("[role=treeitem]")
        [target].focus();
    }
  }
  return (
    <div
      aria-label={t("label")}
      {...rootAttributes(host, "resource-tree", "nf-box nf-tree")}
      ref={root}
      role="tree"
      aria-multiselectable
    >
      {rows.map((r, i) => {
        const open = opened.has(r.id),
          retry = open && branches[r.id] === null;
        return (
          <div
            key={r.id}
            role="treeitem"
            aria-level={r.level}
            aria-posinset={r.position}
            aria-setsize={r.siblings}
            aria-selected={chosen.has(r.id)}
            aria-expanded={r.branch ? open : undefined}
            tabIndex={r.id === tabStop ? 0 : -1}
            onFocus={() => setFocus(r.id)}
            style={{ paddingInlineStart: r.level * 16 }}
            onKeyDown={(e) => key(e, i)}
            onClick={(e) => {
              e.currentTarget.focus();
              if (r.branch && !e.shiftKey && !e.ctrlKey && !e.metaKey)
                retry ? fetchBranch(r.id) : toggle(r.id);
              else select(i, e.shiftKey);
            }}
          >
            {r.branch ? (open ? "▾ " : "▸ ") : "· "}
            {r.label}
            {open && (
              <span aria-live="polite">
                {retry
                  ? " — " + t("failed")
                  : !branches[r.id]
                    ? " — " + t("loading")
                    : branches[r.id]?.length === 0
                      ? " — " + t("empty")
                      : ""}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

export type Command = {
  id: string;
  label: string;
  group: string;
  destructive?: boolean;
  run: () => void | Promise<void>;
};
/**
 * A command that goes to a page. Choosing it closes the palette and returns
 * focus to the control that opened it, then the link navigates.
 */
export type CommandLink = {
  id: string;
  label: string;
  group: string;
  href: string;
};
export type CommandPaletteProps = RootProps & {
  shortcut?: string;
  search: (
    query: string,
    signal: AbortSignal,
  ) => Promise<(Command | CommandLink)[]>;
  linkComponent?: LinkComponent;
  messages?: MessageOverrides<"CommandPalette">;
};
export function CommandPalette({
  shortcut = "k",
  search,
  linkComponent,
  messages,
  ...host
}: CommandPaletteProps) {
  const { t } = useCopy("CommandPalette", english.CommandPalette, messages);
  const dialog = useRef<HTMLDialogElement>(null),
    previous = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState(false),
    [recent, setRecent] = useState<string[]>([]);
  function show() {
    if (dialog.current?.open) return;
    previous.current = document.activeElement as HTMLElement;
    dialog.current?.showModal();
    // Orca stays silent when the field gets the focus while the browser still
    // hides the page behind the dialog, so the content follows the dialog.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (dialog.current?.open) setOpen(true);
      }),
    );
  }
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === shortcut.toLowerCase() &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        show();
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [shortcut]);
  return (
    <>
      <Button
        {...rootAttributes(host, "button")}
        onClick={show}
        aria-keyshortcuts={"Control+" + shortcut + " Meta+" + shortcut}
      >
        {t("commands")}
      </Button>
      <dialog
        data-nf-part="command-palette"
        className="nf-box nf-dialog"
        ref={dialog}
        aria-label={t("commands")}
        onClose={() => {
          setOpen(false);
          previous.current?.focus();
        }}
      >
        {open && (
          <Results
            search={search}
            linkComponent={linkComponent}
            messages={messages}
            recent={recent}
            done={(id) => {
              if (id)
                setRecent([id, ...recent.filter((k) => k !== id)].slice(0, 5));
              dialog.current?.close();
            }}
          />
        )}
      </dialog>
    </>
  );
}
function Results({
  search,
  linkComponent,
  recent,
  done,
  messages,
}: {
  search: CommandPaletteProps["search"];
  linkComponent?: LinkComponent;
  recent: string[];
  done: (id?: string) => void;
  messages: CommandPaletteProps["messages"];
}) {
  const { t } = useCopy("CommandPalette", english.CommandPalette, messages);
  const [q, setQ] = useState(""),
    [pending, setPending] = useState<Command>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  const { data, notice } = useResults(
    q,
    (s) => search(q, s),
    "CommandPalette",
    messages,
  );
  const list = data || [];
  const blocks = new Map<string, (Command | CommandLink)[]>();
  if (!q && recent.length)
    blocks.set(
      t("recent"),
      recent.flatMap((id) => list.filter((c) => c.id === id)),
    );
  for (const c of list) {
    if (!q && recent.includes(c.id)) continue;
    blocks.set(c.group, [...(blocks.get(c.group) || []), c]);
  }
  async function execute(c: Command) {
    if (c.destructive && !pending) {
      setPending(c);
      return;
    }
    setBusy(true);
    setError(false);
    try {
      await c.run();
      done(c.id);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className="nf-stack"
      onKeyDown={(e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          const items = Array.from(
            e.currentTarget.querySelectorAll<HTMLElement>(
              "input,button:not(:disabled),a[href]",
            ),
          );
          e.preventDefault();
          items[
            (items.indexOf(e.target as HTMLElement) +
              (e.key === "ArrowDown" ? 1 : -1) +
              items.length) %
              items.length
          ]?.focus();
        }
      }}
    >
      {pending ? (
        <>
          <strong>{t("confirmTitle", { command: pending.label })}</strong>
          <Button
            tone="danger"
            disabled={busy}
            onClick={() => execute(pending)}
          >
            {t("confirm")}
          </Button>
          <Button disabled={busy} onClick={() => setPending(undefined)}>
            {t("cancel")}
          </Button>
        </>
      ) : (
        <>
          <input
            autoFocus
            aria-label={t("searchCommands")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || !list.length || busy) return;
              const first = [...blocks.values()].flat()[0];
              if ("href" in first)
                e.currentTarget.parentElement
                  ?.querySelector<HTMLAnchorElement>("a[href]")
                  ?.click();
              else execute(first);
            }}
          />
          {notice}
          <LiveMessage
            className={data && !list.length ? undefined : "nf-visually-hidden"}
          >
            {data &&
              (list.length
                ? q && t("results", { count: list.length })
                : t("empty"))}
          </LiveMessage>
          {[...blocks].map(([group, items]) =>
            items.length ? (
              <div className="nf-stack" key={group}>
                <b>{group}</b>
                {items.map((c) =>
                  "href" in c ? (
                    <LinkButton
                      key={c.id}
                      href={c.href}
                      linkComponent={linkComponent}
                      onClick={(e) => isPlainClick(e) && done(c.id)}
                    >
                      {c.label}
                    </LinkButton>
                  ) : (
                    <Button
                      disabled={busy}
                      key={c.id}
                      onClick={() => execute(c)}
                    >
                      {c.label}
                    </Button>
                  ),
                )}
              </div>
            ) : null,
          )}
        </>
      )}
      {error && <span role="alert">{t("failed")}</span>}
      <Button onClick={() => done()}>{t("close")}</Button>
    </div>
  );
}
