"use client";
import {
  useEffect,
  useId,
  useState,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import * as english from "./catalog.js";
import { keepFocus } from "./focus.js";
import { Icon, IconButton } from "./icon-button.js";
import { EmptyState } from "./layout.js";
import { isPlainClick, type LinkComponent } from "./links.js";
import { LiveMessage } from "./live-message.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, Skeleton } from "./primitives.js";
import { rootAttributes, type RootProps } from "./root.js";
import { search as searchCopy } from "./shared-messages.js";
export type Resource = { id: string; label: string; scope: string };
/** One page of search results. */
export type ResourcePage = { items: Resource[]; hasNext: boolean };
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
  ) => Promise<ResourcePage>;
  messages?: MessageOverrides<"ResourcePicker">;
};
function useResults<T>(
  key: string,
  load: (signal: AbortSignal) => Promise<T>,
) {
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
    failed: result?.key === key && !!result.error,
    retry: () => setAttempt((a) => a + 1),
  };
}
/** Shown in place of the results while they load or after a failure. */
function ResultsNotice({
  owner,
  messages,
  failed,
  rows,
  onRetry,
}: {
  owner: "ResourcePicker" | "CommandPalette";
  messages?: MessageOverrides<"ResourcePicker" | "CommandPalette">;
  failed: boolean;
  rows: number;
  onRetry: () => void;
}) {
  const { t } = useCopy(owner, searchCopy, messages);
  return failed ? (
    <div role="alert" className="nf-results-error">
      <span>{t("searchFailed")}</span>
      <Button size="small" onClick={onRetry}>
        {t("retry")}
      </Button>
    </div>
  ) : (
    <div className="nf-results-loading">
      <span role="status" className="nf-visually-hidden">
        {t("loading")}
      </span>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} />
      ))}
    </div>
  );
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
  const { data, failed, retry } = useResults(
    JSON.stringify([query, page]),
    (s) => search(scope, query, page, s),
  );
  // Loading keeps the number of rows and the state of Next, so that nothing
  // moves and the button in use keeps the focus.
  const last = useRef({ rows: 3, hasNext: false });
  if (data)
    last.current = {
      rows: Math.min(10, Math.max(3, data.items.length)),
      hasNext: data.hasNext,
    };
  const input = useRef<HTMLInputElement>(null),
    previous = useRef<HTMLButtonElement>(null),
    next = useRef<HTMLButtonElement>(null);
  const isFirst = page === 1,
    isLast = !last.current.hasNext;
  useEffect(() => {
    // The first and last page disable the button that led to them.
    const active = document.activeElement;
    if (isFirst && active === previous.current)
      (isLast ? input : next).current?.focus();
    else if (isLast && active === next.current)
      (isFirst ? input : previous).current?.focus();
  }, [isFirst, isLast]);
  const name = useId();
  const invalid = value.filter((v) => v.scope !== scope);
  return (
    <div {...rootAttributes(host, "resource-picker", "nf-box nf-picker")}>
      <div className="nf-search">
        <Icon name="search" />
        <input
          type="search"
          ref={input}
          aria-label={t("find")}
          placeholder={t("placeholder", { scope })}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
        />
      </div>
      {invalid.length > 0 && (
        <div role="alert" className="nf-results-error">
          <span>
            {t("outsideScope")}{" "}
            {invalid.map((v) => v.label + " · " + v.scope).join(", ")}
          </span>
          <Button
            size="small"
            onClick={() => {
              onChange(value.filter((v) => v.scope === scope));
              input.current?.focus();
            }}
          >
            {t("removeInvalid")}
          </Button>
        </div>
      )}
      {!data ? (
        <ResultsNotice
          owner="ResourcePicker"
          messages={messages}
          failed={failed}
          rows={last.current.rows}
          onRetry={() => {
            input.current?.focus();
            retry();
          }}
        />
      ) : !data.items.length ? (
        <EmptyState
          role="status"
          title={query ? t("empty") : t("none", { scope })}
          description={query ? t("emptyHint") : undefined}
        />
      ) : (
        <div
          className="nf-picker-list"
          role={multiple ? "group" : "radiogroup"}
          aria-label={t("results")}
        >
          {data.items.map((r) => {
            const same = (v: Resource) => v.id === r.id && v.scope === r.scope;
            return (
              <label key={JSON.stringify([r.scope, r.id])}>
                <input
                  type={multiple ? "checkbox" : "radio"}
                  name={multiple ? undefined : name}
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
                />
                <span>{r.label}</span>{" "}
                <span className="nf-supporting">{r.scope}</span>
              </label>
            );
          })}
        </div>
      )}
      <div className="nf-picker-foot">
        <span>
          {t("page", { page: number(page) })}
          {value.length > 0 &&
            " · " + t("selected", { count: number(value.length) })}
        </span>
        <Button
          size="small"
          ref={previous}
          disabled={isFirst}
          onClick={() => {
            // The page after the previous one exists, so Next can be used.
            last.current.hasNext = true;
            setPage(page - 1);
          }}
        >
          {t("previous")}
        </Button>
        <Button
          size="small"
          ref={next}
          disabled={isLast}
          onClick={() => data && setPage(page + 1)}
        >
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
            style={{ "--nf-depth": r.level - 1 } as CSSProperties}
            onKeyDown={(e) => key(e, i)}
            onClick={(e) => {
              e.currentTarget.focus();
              if (r.branch && !e.shiftKey && !e.ctrlKey && !e.metaKey)
                retry ? fetchBranch(r.id) : toggle(r.id);
              else select(i, e.shiftKey);
            }}
          >
            <span className="nf-tree-icon">
              {r.branch && <Icon name="next" />}
            </span>
            {r.label}
            {open && (
              <span
                aria-live="polite"
                className="nf-tree-note"
                data-failed={retry || undefined}
              >
                {retry ? (
                  t("failed")
                ) : !branches[r.id] ? (
                  <>
                    <span aria-hidden="true" className="nf-spinner" />
                    {t("loading")}
                  </>
                ) : (
                  branches[r.id]?.length === 0 && t("empty")
                )}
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
        icon={<Icon name="search" />}
        onClick={show}
        aria-keyshortcuts={"Control+" + shortcut + " Meta+" + shortcut}
      >
        {t("commands")}
      </Button>
      <dialog
        data-nf-part="command-palette"
        className="nf-box nf-dialog nf-palette"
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
  const Link = linkComponent ?? "a";
  const [q, setQ] = useState(""),
    [pending, setPending] = useState<Command>(),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(false);
  const root = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null);
  const uid = useId();
  const { data, failed, retry } = useResults(q, (s) => search(q, s));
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
  const first = [...blocks.values()].flat()[0];
  async function run(c: Command) {
    setBusy(c.id);
    setError(false);
    try {
      await c.run();
      done(c.id);
    } catch {
      setError(true);
    } finally {
      setBusy("");
    }
  }
  function execute(c: Command) {
    if (c.destructive && !pending) {
      setError(false);
      setPending(c);
      return;
    }
    // The command in use is disabled while it runs.
    void keepFocus(
      root.current,
      () => run(c),
      () => input.current ?? root.current?.querySelector("button"),
    );
  }
  return (
    <div
      ref={root}
      onKeyDown={(e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          const items = Array.from(
            e.currentTarget.querySelectorAll<HTMLElement>(
              pending
                ? "button:not(:disabled)"
                : "input,.nf-command:not(:disabled)",
            ),
          );
          e.preventDefault();
          items[
            (Math.max(0, items.indexOf(e.target as HTMLElement)) +
              (e.key === "ArrowDown" ? 1 : -1) +
              items.length) %
              items.length
          ]?.focus();
        }
      }}
    >
      {pending ? (
        <div className="nf-palette-confirm">
          <strong className="nf-dialog-title">
            {t("confirmTitle", { command: pending.label })}
          </strong>
          <div className="nf-supporting">{t("confirmHint")}</div>
          {error && <div role="alert">{t("failed")}</div>}
          <div className="nf-dialog-footer">
            <Button
              autoFocus
              disabled={!!busy}
              onClick={() => {
                setError(false);
                setPending(undefined);
              }}
            >
              {t("cancel")}
            </Button>
            <Button
              tone="danger"
              isLoading={!!busy}
              onClick={() => execute(pending)}
            >
              {t("confirm")}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="nf-search">
            <Icon name="search" />
            <input
              autoFocus
              ref={input}
              aria-label={t("searchCommands")}
              placeholder={t("placeholder")}
              autoComplete="off"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                // Or the same key press also uses the button that is focused next.
                e.preventDefault();
                if (e.repeat || !first || busy) return;
                if ("href" in first)
                  root.current
                    ?.querySelector<HTMLAnchorElement>("a.nf-command")
                    ?.click();
                else execute(first);
              }}
            />
            <IconButton
              className="nf-quiet"
              icon="remove"
              tip={t("close")}
              label={t("close")}
              onClick={() => done()}
            />
          </div>
          {error && <div role="alert">{t("failed")}</div>}
          <div className="nf-palette-list">
            {!data && (
              <ResultsNotice
                owner="CommandPalette"
                messages={messages}
                failed={failed}
                rows={4}
                onRetry={() => {
                  input.current?.focus();
                  retry();
                }}
              />
            )}
            <LiveMessage
              className={data && !first ? undefined : "nf-visually-hidden"}
            >
              {data &&
                (first ? (
                  q && t("results", { count: list.length })
                ) : (
                  <EmptyState
                    title={t("empty")}
                    description={q ? t("emptyHint") : undefined}
                  />
                ))}
            </LiveMessage>
            {[...blocks].map(([group, items], block) =>
              items.length ? (
                <div
                  key={group}
                  role="group"
                  aria-labelledby={uid + "-group-" + block}
                >
                  <strong id={uid + "-group-" + block}>{group}</strong>
                  {items.map((c) => {
                    const shared = {
                      className: "nf-command",
                      "data-first": c === first || undefined,
                    };
                    if ("href" in c)
                      return (
                        <Link
                          {...shared}
                          key={c.id}
                          href={c.href}
                          onClick={(e) => {
                            if (isPlainClick(e)) done(c.id);
                          }}
                        >
                          <span>{c.label}</span>
                          <Icon name="next" />
                        </Link>
                      );
                    const note = uid + "-note-" + encodeURIComponent(c.id);
                    return (
                      <button
                        {...shared}
                        key={c.id}
                        type="button"
                        disabled={!!busy}
                        aria-busy={busy === c.id}
                        aria-describedby={c.destructive ? note : undefined}
                        data-destructive={c.destructive || undefined}
                        onClick={() => execute(c)}
                      >
                        <span>{c.label}</span>
                        {busy === c.id && (
                          <span aria-hidden="true" className="nf-spinner" />
                        )}
                        {c.destructive && (
                          // Hidden here, so that the name stays the label.
                          <span
                            id={note}
                            aria-hidden="true"
                            className="nf-supporting"
                          >
                            {t("destructive")}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : null,
            )}
          </div>
          <div className="nf-palette-keys">
            <span>
              <kbd className="nf-key">↑</kbd> <kbd className="nf-key">↓</kbd>{" "}
              {t("move")}
            </span>
            <span>
              <kbd className="nf-key">{t("enterKey")}</kbd> {t("run")}
            </span>
            <span>
              <kbd className="nf-key">{t("escapeKey")}</kbd> {t("close")}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
