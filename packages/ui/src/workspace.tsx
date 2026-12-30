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
import { Icon, IconButton } from "./icon-button.js";
import {
  Button,
  StatusIndicator,
  type StatusIndicatorProps,
} from "./primitives.js";
import { EmptyState, Notice } from "./layout.js";
import type { StorageAdapter } from "./collection-models.js";
import { rootAttributes, type RootProps } from "./root.js";
export type BulkAction = {
  label: string;
  run: (id: string) => Promise<void>;
  /** Marks an action that deletes or stops something. */
  destructive?: boolean;
};
export type BulkActionBarProps = RootProps & {
  selection: string[];
  matching: string[];
  actions: BulkAction[];
  onComplete?: (label: string, ids: string[]) => void;
  onClear: () => void;
  messages?: MessageOverrides<"BulkActionBar">;
};
export function BulkActionBar({
  selection,
  matching,
  actions,
  onClear,
  onComplete,
  messages,
  ...host
}: BulkActionBarProps) {
  const { t } = useCopy("BulkActionBar", english.BulkActionBar, messages);
  const [all, setAll] = useState(false),
    [plan, setPlan] = useState<{ ids: string[]; action: BulkAction }>(),
    [busy, setBusy] = useState(false),
    [results, setResults] = useState<Map<string, "succeeded" | "failed">>(
      new Map(),
    );
  async function run(ids: string[], action: BulkAction) {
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
  const chosen = new Set(selection);
  const ids = Array.from(all ? new Set(matching) : chosen);
  const failed = [...results].filter(([, v]) => v === "failed").map(([k]) => k);
  const last = useRef<BulkAction | null>(null),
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
                  : t("selected", { count: selection.length })}
              </strong>
            </LiveMessage>
            {(all || matching.some((id) => !chosen.has(id))) && (
              <Button size="small" onClick={() => setAll(!all)}>
                {all
                  ? t("selectOnly", { count: selection.length })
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
      <div className="nf-box nf-scope" aria-busy={waiting}>
        <ol>
          {keys.map((key, i) => {
            const list = options.filter((o) =>
              keys.slice(0, i).every((k) => o[k] === value[k]),
            );
            const unique = Array.from(new Set(list.map((o) => o[key])));
            return (
              <li key={key}>
                <label>
                  <span>{t(key)}</span>
                  <select
                    className="nf-input nf-select"
                    disabled={waiting}
                    value={value[key]}
                    onChange={(e) => {
                      const menu = e.currentTarget;
                      const next = list.find(
                        (o) => o[key] === menu.value && !o.unavailable,
                      );
                      // Waiting for the guard disables the menu in use.
                      void keepFocus(
                        menu,
                        () => choose(next),
                        () => menu,
                      );
                    }}
                  >
                    {!unique.includes(value[key]) && (
                      <option disabled>{value[key]}</option>
                    )}
                    {unique.map((v) => (
                      <option
                        key={v}
                        disabled={
                          !list.some((o) => o[key] === v && !o.unavailable)
                        }
                      >
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
              </li>
            );
          })}
        </ol>
        <LiveMessage className="nf-scope-note">
          {waiting && t("switching")}
        </LiveMessage>
        {error && <div role="alert">{t("failed")}</div>}
      </div>
      {available ? (
        <div key={current}>{children}</div>
      ) : (
        <Notice tone="warning" role="alert">
          {t("unavailable")}
        </Notice>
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
  current: string;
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
  current,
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
  const path = flat.get(current) || [];
  const key = "nf-nav:" + workspace;
  const [pins, setPins] = useState<string[]>([]),
    [recent, setRecent] = useState<string[]>([]),
    [ready, setReady] = useState(false),
    [error, setError] = useState(false);
  const [shortcuts, setShortcuts] = useState(false);
  const nav = useRef<HTMLElement>(null),
    toggle = useRef<HTMLButtonElement>(null);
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
      [...new Set([current, ...old])].filter((id) => flat.has(id)).slice(0, 5),
    );
  }, [current, access, ready]);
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
  /** Only the item in the main list is marked as the active one. */
  function link(item: NavItem, mini = false, main = false) {
    const badge = main ? item.badge : undefined;
    const badgeId = uid + "-badge-" + encodeURIComponent(item.id);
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
      "aria-current": item.id === current ? ("page" as const) : undefined,
      "aria-describedby": badge && badgeId,
      className: !main
        ? ""
        : item.id === current
          ? "current"
          : path.includes(item)
            ? "nf-nav-path"
            : "",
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
      <div key={n.id} className="nf-nav-item">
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
  const pinned = pins.includes(current);
  const pinLabel = t(pinned ? "unpinCurrent" : "pinCurrent");
  const pin = (id: string) =>
    setPins(pins.includes(id) ? pins.filter((x) => x !== id) : [...pins, id]);
  function saved(kind: "pinned" | "recent", ids: string[]) {
    const pages = ids.flatMap((id) => flat.get(id)?.slice(-1) ?? []);
    if (!pages.length && (collapsed || kind === "recent")) return null;
    const titleId = uid + "-" + kind;
    return (
      <div>
        <strong
          id={titleId}
          className={collapsed ? "nf-visually-hidden" : undefined}
        >
          {t(kind)}
        </strong>
        {pages.length ? (
          <ul aria-labelledby={titleId}>
            {pages.map((page) => (
              <li key={page.id}>
                {link(page, collapsed)}
                {kind === "pinned" && !collapsed && (
                  <IconButton
                    className="nf-quiet"
                    icon="remove"
                    tip={t("unpin")}
                    label={t("unpinPage", { page: page.label })}
                    onClick={() =>
                      void keepFocus(
                        nav.current,
                        async () => pin(page.id),
                        () => toggle.current,
                      )
                    }
                  />
                )}
              </li>
            ))}
          </ul>
        ) : (
          <span className="nf-supporting">{t("nonePinned")}</span>
        )}
      </div>
    );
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
      {mobile && (
        <Button
          className="nf-nav-close"
          icon={<Icon name="remove" />}
          onClick={onDismiss}
        >
          {t("closeMenu")}
        </Button>
      )}
      {breadcrumbs && !collapsed && path.length > 0 && (
        <nav className="nf-breadcrumbs" aria-label={t("breadcrumbs")}>
          <ol>
            {path.map((n) => (
              <li key={n.id}>{link(n)}</li>
            ))}
          </ol>
        </nav>
      )}
      <div className="nf-nav-items">{render(items)}</div>
      {preferences?.showShortcuts !== false && (
        <div className="nf-nav-saved">
          <button
            type="button"
            ref={toggle}
            title={t("shortcuts")}
            aria-label={t("shortcuts")}
            aria-expanded={shortcuts}
            onClick={() => setShortcuts(!shortcuts)}
          >
            <Icon name="pin" />
            {!collapsed && (
              <>
                <span>{t("shortcuts")}</span>
                <Icon name="more" />
              </>
            )}
          </button>
          {shortcuts && (
            <div className="nf-nav-lists">
              {path.length > 0 &&
                (collapsed ? (
                  <IconButton
                    className="nf-quiet"
                    icon={pinned ? "remove" : "pin"}
                    tip={pinLabel}
                    label={pinLabel}
                    onClick={() => pin(current)}
                  />
                ) : (
                  <Button size="small" onClick={() => pin(current)}>
                    {pinLabel}
                  </Button>
                ))}
              {saved("pinned", pins)}
              {/* The active page is always the latest one, so it adds nothing. */}
              {saved(
                "recent",
                recent.filter((id) => id !== current),
              )}
            </div>
          )}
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
  onCancel?: (id: string) => void | Promise<void>;
  onRetry?: (id: string) => void | Promise<void>;
  messages?: MessageOverrides<"OperationsCenter">;
};
export function OperationsCenter({
  ids,
  subscribe,
  onCancel,
  onRetry,
  messages,
  ...host
}: OperationsCenterProps) {
  const { t } = useCopy(
    "OperationsCenter",
    english.OperationsCenter,
    messages,
  );
  const shared = { subscribe, onCancel, onRetry, messages };
  return (
    <div
      {...rootAttributes(
        host,
        "operations-center",
        "nf-box nf-life nf-operations",
      )}
    >
      {!ids.length ? (
        <EmptyState title={t("empty")} description={t("emptyHint")} />
      ) : (
        <ul>
          {ids.map((id) => (
            <Operation key={id} id={id} {...shared} />
          ))}
        </ul>
      )}
    </div>
  );
}
const jobTones: Record<Job["state"], StatusIndicatorProps["status"]> = {
  queued: "neutral",
  running: "info",
  canceled: "neutral",
  completed: "success",
  failed: "danger",
};
function Operation({
  id,
  subscribe,
  onCancel,
  onRetry,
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
  const row = useRef<HTMLLIElement>(null);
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
  /** Cancel and Retry replace each other, so the focus goes to the new one. */
  const button = (label: string, action: typeof onCancel) =>
    action && (
      <Button
        size="small"
        isLoading={busy}
        onClick={() =>
          void keepFocus(
            row.current,
            () => run(action),
            () => row.current?.querySelector("button"),
          )
        }
      >
        {label}
      </Button>
    );
  return (
    <li ref={row}>
      <strong>{job?.label || id}</strong>
      <LiveMessage className="nf-operation-state">
        <StatusIndicator size="small" status={state ? jobTones[state] : "neutral"}>
          {t(state ?? "connecting")}
        </StatusIndicator>{" "}
        {state === "running" && job?.progress != null
          ? percent(Math.floor(job.progress / 10) * 10)
          : ""}
      </LiveMessage>
      {state === "running" && (
        <progress aria-label={job?.label} value={job?.progress} max={100} />
      )}
      <div className="nf-operation-action">
        {job?.canCancel &&
          (state === "queued" || state === "running") &&
          button(t("cancel"), onCancel)}
        {job?.canRetry &&
          (state === "failed" || state === "canceled") &&
          button(t("retry"), onRetry)}
      </div>
      {error && (
        <div role="alert">
          <span>{t(error)}</span>
          {error === "connectFailed" && (
            <Button
              size="small"
              onClick={() => {
                setError("");
                setAttempt(attempt + 1);
              }}
            >
              {t("reconnect")}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
