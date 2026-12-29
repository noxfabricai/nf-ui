"use client";
import {
  useEffect,
  useId,
  useState,
  useRef,
  type MouseEvent,
  type ReactNode,
} from "react";
import * as english from "./catalog.js";
import { formatNumber } from "./format-message.js";
import { isPlainClick, type LinkComponent } from "./links.js";
import { LiveMessage } from "./live-message.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { keepFocus } from "./focus.js";
import { Button, StatusIndicator } from "./primitives.js";
import { EmptyState } from "./layout.js";
import type { StorageAdapter } from "./collection-models.js";
import { rootAttributes, type RootProps } from "./root.js";
type Action = {
  label: string;
  run: (id: string) => Promise<void>;
  /** Marks an action that deletes or stops something. */
  destructive?: boolean;
};
export type BulkActionBarProps = RootProps & {
  selected: string[];
  matching: string[];
  actions: Action[];
  onComplete?: (label: string, ids: string[]) => void;
  onClear: () => void;
  messages?: MessageOverrides<"BulkActionBar">;
};
export function BulkActionBar({
  selected,
  matching,
  actions,
  onClear,
  onComplete,
  messages,
  ...host
}: BulkActionBarProps) {
  const { t } = useCopy("BulkActionBar", english.BulkActionBar, messages);
  const [all, setAll] = useState(false),
    [plan, setPlan] = useState<{ ids: string[]; action: Action }>(),
    [busy, setBusy] = useState(false),
    [results, setResults] = useState<Map<string, "succeeded" | "failed">>(
      new Map(),
    );
  async function run(ids: string[], action: Action) {
    setBusy(true);
    const next = new Map(results);
    let index = 0;
    async function worker() {
      while (index < ids.length) {
        const id = ids[index++];
        try {
          await action.run(id);
          next.set(id, "succeeded");
        } catch {
          next.set(id, "failed");
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(ids.length, 6) }, worker));
    setResults(next);
    setBusy(false);
    setPlan(undefined);
    onComplete?.(
      action.label,
      ids.filter((id) => next.get(id) === "succeeded"),
    );
  }
  const chosen = new Set(selected);
  const ids = Array.from(all ? new Set(matching) : chosen);
  const failed = [...results].filter(([, v]) => v === "failed").map(([k]) => k);
  const last = useRef<Action | null>(null),
    root = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(25);
  /** Each step replaces the buttons, so the focus goes to the first new one. */
  const step = (work: () => void | Promise<void>) =>
    void keepFocus(
      root.current,
      async () => work(),
      () => root.current?.querySelector("button"),
    );
  return (
    <div
      {...rootAttributes(host, "bulk-action-bar", "nf-box nf-stack")}
      ref={root}
    >
      {/* With keys, a button never turns into another one that has the focus. */}
      {plan ? (
        <div className="nf-bulk" key="plan">
          <strong>
            {t("confirmTitle", {
              action: plan.action.label,
              count: plan.ids.length,
            })}
          </strong>
          <div className="nf-bulk-end">
            <Button
              disabled={busy}
              onClick={() => step(() => setPlan(undefined))}
            >
              {t("cancel")}
            </Button>
            <Button
              tone={plan.action.destructive ? "danger" : "primary"}
              isLoading={busy}
              onClick={() => {
                last.current = plan.action;
                step(() => run(plan.ids, plan.action));
              }}
            >
              {t("confirm")}
            </Button>
          </div>
        </div>
      ) : results.size ? (
        <>
          <div className="nf-bulk" key="results">
            <strong role="status">
              {t("succeededCount", { count: results.size - failed.length })} ·{" "}
              {t("failedCount", { count: failed.length })}
            </strong>
            <div className="nf-bulk-end">
              {!!failed.length && (
                <Button
                  onClick={() =>
                    step(() => setPlan({ ids: failed, action: last.current! }))
                  }
                >
                  {t("retryFailed")}
                </Button>
              )}
              <Button
                onClick={() => {
                  setResults(new Map());
                  setAll(false);
                  setLimit(25);
                  onClear();
                }}
              >
                {t("done")}
              </Button>
            </div>
          </div>
          <ul className="nf-ranges">
            {[...results]
              .sort((a, b) => a[1].localeCompare(b[1]))
              .slice(0, limit)
              .map(([id, status]) => (
                <li key={id}>
                  <span>{id}</span>
                  <StatusIndicator
                    size="small"
                    status={status === "failed" ? "danger" : "success"}
                  >
                    {t(status)}
                  </StatusIndicator>
                </li>
              ))}
          </ul>
          {limit < results.size && (
            <div>
              <Button size="small" onClick={() => setLimit(limit + 25)}>
                {t("showMore")}
              </Button>
            </div>
          )}
        </>
      ) : (
        <div className="nf-bulk" key="actions">
          <div role="group" aria-label={t("scope")} className="nf-bulk-scope">
            <LiveMessage>
              <strong>
                {all
                  ? t("allMatching", { count: matching.length })
                  : t("selected", { count: selected.length })}
              </strong>
            </LiveMessage>
            {(all || matching.some((id) => !chosen.has(id))) && (
              <Button size="small" onClick={() => setAll(!all)}>
                {all
                  ? t("selectOnly", { count: selected.length })
                  : t("selectMatching", { count: matching.length })}
              </Button>
            )}
          </div>
          <div className="nf-bulk-actions">
            {actions.map((a) => (
              <Button
                key={a.label}
                data-destructive={a.destructive || undefined}
                disabled={!ids.length}
                onClick={() => step(() => setPlan({ ids, action: a }))}
              >
                {a.label}
              </Button>
            ))}
          </div>
          <Button
            className="nf-bulk-clear"
            onClick={() => {
              setAll(false);
              onClear();
            }}
          >
            {t("clear")}
          </Button>
        </div>
      )}
    </div>
  );
}

export type Scope = {
  organization: string;
  project: string;
  environment: string;
  region: string;
  unavailable?: boolean;
};
export type ScopeSwitcherProps = RootProps & {
  options: Scope[];
  value: Scope;
  onChange: (scope: Scope) => void;
  guard?: (next: Scope) => boolean | Promise<boolean>;
  children?: ReactNode;
  messages?: MessageOverrides<"ScopeSwitcher">;
};
const keys = ["organization", "project", "environment", "region"] as const;
export function ScopeSwitcher({
  options,
  value,
  onChange,
  guard,
  children,
  messages,
  ...host
}: ScopeSwitcherProps) {
  const { t } = useCopy("ScopeSwitcher", english.ScopeSwitcher, messages);
  const [waiting, setWaiting] = useState(false),
    [error, setError] = useState(false);
  const current = JSON.stringify(keys.map((k) => value[k]));
  const revision = useRef(0);
  useEffect(() => {
    revision.current++;
    setWaiting(false);
    setError(false);
    return () => {
      revision.current++;
    };
  }, [current]);
  async function choose(next?: Scope) {
    if (!next) return;
    const token = revision.current;
    setWaiting(true);
    setError(false);
    try {
      const allowed = !guard || (await guard(next));
      if (token === revision.current && allowed) onChange(next);
    } catch {
      if (token === revision.current) setError(true);
    } finally {
      if (token === revision.current) setWaiting(false);
    }
  }
  const available = options.some(
    (s) => keys.every((k) => s[k] === value[k]) && !s.unavailable,
  );
  return (
    <div {...rootAttributes(host, "scope-switcher", "nf-stack")}>
      <div className="nf-box nf-row">
        {keys.map((key, i) => {
          const list = options.filter((o) =>
            keys.slice(0, i).every((k) => o[k] === value[k]),
          );
          const unique = Array.from(new Set(list.map((o) => o[key])));
          return (
            <label key={key}>
              {t(key)}{" "}
              <select
                disabled={waiting}
                value={value[key]}
                onChange={(e) =>
                  choose(
                    list.find(
                      (o) => o[key] === e.target.value && !o.unavailable,
                    ),
                  )
                }
              >
                {!unique.includes(value[key]) && (
                  <option disabled>{value[key]}</option>
                )}
                {unique.map((v) => (
                  <option
                    key={v}
                    disabled={!list.some((o) => o[key] === v && !o.unavailable)}
                  >
                    {v}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
        {error && <span role="alert">{t("failed")}</span>}
      </div>
      {available ? (
        <div key={current}>{children}</div>
      ) : (
        <span role="alert">{t("unavailable")}</span>
      )}
    </div>
  );
}

export type NavItem = {
  id: string;
  label: string;
  /** Renders a native link. Without it, the item is a button for onNavigate. */
  href?: string;
  icon?: ReactNode;
  /** A short count, with the text that describes it to screen readers. */
  badge?: { value: string | number; label: string };
  children?: NavItem[];
};
export type NavigationProps = RootProps & {
  items: NavItem[];
  active: string;
  /**
   * Handles unmodified clicks in place of the link. Leave it out to let href
   * and linkComponent navigate. Items without href or onNavigate are headings.
   */
  onNavigate?: (id: string) => void;
  linkComponent?: LinkComponent;
  workspace: string;
  storage?: StorageAdapter;
  collapsed?: boolean;
  mobile?: boolean;
  onDismiss?: () => void;
  breadcrumbs?: boolean;
  preferences?: { showShortcuts?: boolean };
  messages?: MessageOverrides<"Navigation">;
};
export function Navigation(props: NavigationProps) {
  return <WorkspaceNav key={props.workspace} {...props} />;
}
function WorkspaceNav({
  items,
  active,
  onNavigate,
  linkComponent,
  workspace,
  storage,
  collapsed = false,
  mobile = false,
  onDismiss,
  breadcrumbs = true,
  preferences,
  messages,
  ...host
}: NavigationProps) {
  const { t } = useCopy("Navigation", english.Navigation, messages);
  const flat = new Map<string, NavItem[]>();
  function collect(nodes: NavItem[], path: NavItem[]) {
    for (const node of nodes) {
      const chain = [...path, node];
      flat.set(node.id, chain);
      if (node.children) collect(node.children, chain);
    }
  }
  collect(items, []);
  const path = flat.get(active) || [];
  const key = "nf-nav:" + workspace;
  const [pins, setPins] = useState<string[]>([]),
    [recent, setRecent] = useState<string[]>([]),
    [ready, setReady] = useState(false),
    [error, setError] = useState(false);
  const [shortcuts, setShortcuts] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const uid = useId();
  const access = JSON.stringify([...flat.keys()]);
  useEffect(() => {
    try {
      const data = JSON.parse(storage?.getItem(key) || "{}");
      if (Array.isArray(data.pins)) setPins(data.pins);
      if (Array.isArray(data.recent)) setRecent(data.recent);
    } catch {
      setError(true);
    }
    setReady(true);
  }, [storage, key]);
  useEffect(() => {
    if (!ready) return;
    setPins((old) => old.filter((id) => flat.has(id)));
    setRecent((old) =>
      [...new Set([active, ...old])].filter((id) => flat.has(id)).slice(0, 5),
    );
  }, [active, access, ready]);
  useEffect(() => {
    if (ready)
      try {
        storage?.setItem(
          key,
          JSON.stringify({
            pins: pins.filter((id) => flat.has(id)),
            recent: recent.filter((id) => flat.has(id)),
          }),
        );
      } catch {
        setError(true);
      }
  }, [ready, storage, key, pins, recent]);
  useEffect(() => {
    if (mobile) {
      const last = document.activeElement as HTMLElement;
      nav.current?.querySelector("button")?.focus();
      return () => last?.focus();
    }
  }, [mobile]);
  function link(item: NavItem, mini = false, withBadge = false) {
    const badge = withBadge ? item.badge : undefined;
    const badgeId = uid + "-badge-" + encodeURIComponent(item.id);
    const isCurrent = path.some((n) => n.id === item.id);
    const content = (
      <>
        {item.icon}
        {mini ? (
          !item.icon && item.label.slice(0, 1)
        ) : (
          <span>{item.label}</span>
        )}
        {badge && (
          <>
            <span className="nf-badge" aria-hidden="true">
              {badge.value}
            </span>
            <span id={badgeId} hidden>
              {badge.label}
            </span>
          </>
        )}
      </>
    );
    // The name stays the label, so a changing count never renames the control.
    const shared = {
      title: item.label,
      "aria-current": item.id === active ? ("page" as const) : undefined,
      "aria-describedby": badge && badgeId,
      className: isCurrent ? "current" : "",
    };
    if (item.href === undefined && !onNavigate)
      return (
        <span
          {...shared}
          key={item.id}
          className={"nf-nav-heading " + shared.className}
        >
          {mini ? (
            <>
              <span aria-hidden="true">{content}</span>
              <span className="nf-visually-hidden">{item.label}</span>
            </>
          ) : (
            content
          )}
        </span>
      );
    if (item.href === undefined)
      return (
        <button
          {...shared}
          key={item.id}
          type="button"
          aria-label={item.label}
          onClick={() => {
            onNavigate?.(item.id);
            if (mobile) onDismiss?.();
          }}
        >
          {content}
        </button>
      );
    const Tag = linkComponent ?? "a";
    return (
      <Tag
        {...shared}
        key={item.id}
        href={item.href}
        aria-label={item.label}
        onClick={(event: MouseEvent) => {
          if (!isPlainClick(event)) return;
          if (onNavigate) {
            event.preventDefault();
            onNavigate(item.id);
          }
          if (mobile) onDismiss?.();
        }}
      >
        {content}
      </Tag>
    );
  }
  function render(nodes: NavItem[]): ReactNode {
    return nodes.map((n) => (
      <div key={n.id}>
        {link(n, collapsed, true)}
        {n.children && (
          <div
            className="nf-nested"
            {...(n.href === undefined &&
              !onNavigate && { role: "group", "aria-label": n.label })}
          >
            {render(n.children)}
          </div>
        )}
      </div>
    ));
  }
  return (
    <nav
      aria-label={t("label")}
      {...rootAttributes(host, "navigation", "nf-nav")}
      ref={nav}
      onKeyDown={(e) => {
        if (e.key === "Escape" && mobile) onDismiss?.();
      }}
    >
      {mobile && <Button onClick={onDismiss}>{t("closeMenu")}</Button>}
      {breadcrumbs && !collapsed && path.length > 0 && (
        <nav className="nf-breadcrumbs" aria-label={t("breadcrumbs")}>
          <ol>
            {path.map((n) => (
              <li key={n.id}>{link(n)}</li>
            ))}
          </ol>
        </nav>
      )}
      {render(items)}
      {preferences?.showShortcuts !== false && (
        <button
          type="button"
          title={t("shortcuts")}
          aria-label={t("shortcuts")}
          aria-expanded={shortcuts}
          onClick={() => setShortcuts(!shortcuts)}
        >
          ☆{!collapsed && <span>{t("shortcuts")}</span>}
        </button>
      )}
      {preferences?.showShortcuts !== false && shortcuts && (
        <div>
          {path.length > 0 && (
            <Button
              onClick={() =>
                setPins(
                  pins.includes(active)
                    ? pins.filter((id) => id !== active)
                    : [...pins, active],
                )
              }
            >
              {t(pins.includes(active) ? "unpinCurrent" : "pinCurrent")}
            </Button>
          )}
          {(
            [
              ["pinned", pins],
              ["recent", recent],
            ] as const
          ).map(([label, ids]) => (
            <div key={label}>
              <b>{t(label)}</b>
              {ids.map((id) =>
                flat.has(id)
                  ? link(flat.get(id)!.slice(-1)[0], collapsed)
                  : null,
              )}
            </div>
          ))}
        </div>
      )}
      {error && <span role="alert">{t("storageFailed")}</span>}
    </nav>
  );
}
export type Job = {
  id: string;
  label: string;
  state: "queued" | "running" | "canceled" | "completed" | "failed";
  progress?: number;
  canCancel?: boolean;
  canRetry?: boolean;
};
export type OperationsCenterProps = RootProps & {
  ids: string[];
  subscribe: (id: string, update: (job: Job) => void) => () => void;
  cancel?: (id: string) => void | Promise<void>;
  retry?: (id: string) => void | Promise<void>;
  messages?: MessageOverrides<"OperationsCenter">;
};
export function OperationsCenter({
  ids,
  subscribe,
  cancel,
  retry,
  messages,
  ...host
}: OperationsCenterProps) {
  const { t } = useCopy(
    "OperationsCenter",
    english.OperationsCenter,
    messages,
  );
  const shared = { subscribe, cancel, retry, messages };
  return (
    <div {...rootAttributes(host, "operations-center", "nf-stack")}>
      {!ids.length ? (
        <EmptyState title={t("empty")} />
      ) : (
        ids.map((id) => <Operation key={id} id={id} {...shared} />)
      )}
    </div>
  );
}
function Operation({
  id,
  subscribe,
  cancel,
  retry,
  messages,
}: Omit<OperationsCenterProps, "ids"> & { id: string }) {
  const { t, locale } = useCopy(
    "OperationsCenter",
    english.OperationsCenter,
    messages,
  );
  const [job, setJob] = useState<Job>(),
    [error, setError] = useState<"" | "connectFailed" | "actionFailed">(""),
    [busy, setBusy] = useState(false),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    try {
      const stop = subscribe(id, (next) => {
        if (live && next.id === id) setJob(next);
      });
      return () => {
        live = false;
        stop();
      };
    } catch {
      setError("connectFailed");
    }
  }, [id, subscribe, attempt]);
  async function run(action: (id: string) => void | Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action(id);
    } catch {
      setError("actionFailed");
    } finally {
      setBusy(false);
    }
  }
  const state = job?.state;
  const percent = (value: number) =>
    locale
      ? formatNumber(value / 100, locale, { style: "percent" })
      : value + "%";
  return (
    <div className="nf-box nf-row">
      <b>{job?.label || id}</b>
      <LiveMessage>
        {t(state ?? "connecting")}{" "}
        {state === "running" && job?.progress != null
          ? percent(Math.floor(job.progress / 10) * 10)
          : ""}
      </LiveMessage>
      {state === "running" && (
        <progress aria-label={job?.label} value={job?.progress} max={100} />
      )}
      {cancel &&
        job?.canCancel &&
        (state === "queued" || state === "running") && (
          <Button disabled={busy} onClick={() => run(cancel)}>
            {t("cancel")}
          </Button>
        )}
      {retry &&
        job?.canRetry &&
        (state === "failed" || state === "canceled") && (
          <Button disabled={busy} onClick={() => run(retry)}>
            {t("retry")}
          </Button>
        )}
      {error && (
        <span role="alert">
          {t(error)}{" "}
          <Button
            onClick={() => {
              setError("");
              setAttempt(attempt + 1);
            }}
          >
            {t("reconnect")}
          </Button>
        </span>
      )}
    </div>
  );
}
