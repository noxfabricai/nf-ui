"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import * as english from "./catalog.js";
import { CodeArea } from "./editor-parts.js";
import { keepFocus } from "./focus.js";
import { Field, TextInput } from "./forms.js";
import { Icon, IconButton } from "./icon-button.js";
import { LiveMessage } from "./live-message.js";
import { Timestamp, useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, StatusIndicator } from "./primitives.js";
import {
  normalizeNetwork,
  readAuditFilters,
  reviewNetworks,
  writeAuditFilters,
  type AuditFilters,
} from "./governance-models.js";
import { EmptyState, Notice, Pagination } from "./layout.js";
import { DiffViewer } from "./configuration.js";
import { rootAttributes, type RootProps } from "./root.js";

export type NetworkAllowlistEditorProps = RootProps & {
  networks: string[];
  onConfirm: (networks: string[]) => void | Promise<void>;
  messages?: MessageOverrides<"NetworkAllowlistEditor">;
};
export function NetworkAllowlistEditor({
  networks,
  onConfirm,
  messages,
  ...host
}: NetworkAllowlistEditorProps) {
  const { t, describe } = useCopy(
    "NetworkAllowlistEditor",
    english.NetworkAllowlistEditor,
    messages,
  );
  const [draft, setDraft] = useState(networks.join("\n"));
  const root = useRef<HTMLDivElement>(null),
    input = useRef<HTMLTextAreaElement>(null);
  const [reviewed, setReviewed] = useState(false);
  /** Errors show once people ask for the preview, and then while they type. */
  const [checked, setChecked] = useState(false);
  const [message, setMessage] = useState<"" | "confirmed" | "failed">("");
  const [busy, setBusy] = useState(false);
  const baseline = JSON.stringify(networks);
  useEffect(() => {
    setDraft(networks.join("\n"));
    setReviewed(false);
    setChecked(false);
    setMessage("");
  }, [baseline]);
  const id = useId();
  const entries = useMemo(() => readRanges(draft), [draft]);
  const invalid = checked ? entries.filter((entry) => entry.error) : [];
  /** The issue of each range, by the range that repeats or overlaps another. */
  const notes = new Map<string, string>();
  const preview = reviewed
    ? reviewNetworks(
        entries.flatMap((entry) => entry.cidr ?? []),
        (key, ...params) => {
          const text = t(key, ...(params as never));
          const at = params[0] as { range?: string; second?: string };
          notes.set(String(at.range ?? at.second), text);
          return text;
        },
      )
    : undefined;
  function review() {
    setMessage("");
    setChecked(true);
    setReviewed(true);
  }
  const blocked = !!preview?.issues.length || entries.some((e) => e.error);
  async function confirm() {
    if (!preview || blocked || busy) return;
    setBusy(true);
    setMessage("");
    try {
      await onConfirm(preview.networks);
      setReviewed(false);
      setMessage("confirmed");
    } catch {
      setMessage("failed");
    } finally {
      setBusy(false);
    }
  }
  const previous = new Set(
    networks.flatMap((n) => {
      try {
        return reviewNetworks([n]).networks;
      } catch {
        return [n];
      }
    }),
  );
  const next = new Set(preview?.networks);
  const added = [...next].filter((n) => !previous.has(n));
  const removed = [...previous].filter((n) => !next.has(n));
  const lastOf = new Map(entries.map((entry, i) => [entry.cidr, i]));
  return (
    <div
      {...rootAttributes(
        host,
        "network-allowlist-editor",
        "nf-box nf-editor nf-life",
      )}
      ref={root}
    >
      <Field
        label={t("label")}
        hint={t("hint")}
        controlId={id}
        error={
          invalid.length > 0 && (
            <ul className="nf-line-errors">
              {invalid.map((entry, i) => (
                <li key={i}>
                  {t("lineError", {
                    line: entry.line,
                    error: describe(entry.error),
                  })}
                </li>
              ))}
            </ul>
          )
        }
      >
        <CodeArea
          ref={input}
          rows={6}
          value={draft}
          disabled={busy}
          errorLines={invalid.map((entry) => entry.line)}
          onChange={(e) => {
            setDraft(e.target.value);
            setReviewed(false);
            setMessage("");
          }}
        />
      </Field>
      <div>
        <Button disabled={busy} onClick={review}>
          {t("preview")}
        </Button>
      </div>
      {message && (
        <Notice
          role={message === "failed" ? "alert" : "status"}
          tone={message === "failed" ? "danger" : "success"}
        >
          {t(message)}
        </Notice>
      )}
      {preview && (
        <>
          {preview.unrestricted && (
            <Notice role="alert" tone="warning">
              {t("unrestricted")}
            </Notice>
          )}
          <div className="nf-field">
            <div className="nf-editor-head">
              <span className="nf-field-label" id={id + "-list"}>
                {t("ranges")}
              </span>
              <span className="nf-supporting">
                {t("added", { ranges: added.length })}
                {" · "}
                {t("removed", { ranges: removed.length })}
              </span>
            </div>
            <ul
              className="nf-ranges"
              aria-labelledby={id + "-list"}
              tabIndex={0}
            >
              {entries.map(({ text, cidr, error }, i) => {
                const note =
                  cidr && lastOf.get(cidr) === i
                    ? notes.get(cidr)
                    : undefined;
                return (
                  <li key={i}>
                    <div>
                      <code>{text}</code>
                      {cidr && cidr !== text && (
                        <div className="nf-supporting">
                          {t("normalized", { ranges: cidr })}
                        </div>
                      )}
                      {!!error && (
                        <div className="nf-field-error">{describe(error)}</div>
                      )}
                      {note && (
                        <div className="nf-field-error" role="alert">
                          {note}
                        </div>
                      )}
                    </div>
                    {error || note ? (
                      <StatusIndicator status="danger">
                        {t("rangeError")}
                      </StatusIndicator>
                    ) : previous.has(cidr!) ? (
                      <StatusIndicator status="neutral">
                        {t("rangeKept")}
                      </StatusIndicator>
                    ) : (
                      <StatusIndicator status="success">
                        {t("rangeAdded")}
                      </StatusIndicator>
                    )}
                  </li>
                );
              })}
              {removed.map((range) => (
                <li key={"removed " + range}>
                  <s>
                    <code>{range}</code>
                  </s>
                  <StatusIndicator status="warning">
                    {t("rangeRemoved")}
                  </StatusIndicator>
                </li>
              ))}
              {!entries.length && !removed.length && <li>{t("none")}</li>}
            </ul>
          </div>
          <div className="nf-panel-foot">
            <Button
              tone="primary"
              isLoading={busy}
              disabled={blocked}
              onClick={() =>
                keepFocus(root.current, confirm, () => input.current)
              }
            >
              {t("confirm")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

type RangeEntry = {
  line: number;
  text: string;
  cidr?: string;
  error?: unknown;
};
/** Commas separate ranges too, so one line can have several. */
function readRanges(text: string): RangeEntry[] {
  return text.split("\n").flatMap((line, i) =>
    line
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((text) => {
        const entry: RangeEntry = { line: i + 1, text };
        try {
          entry.cidr = normalizeNetwork(text).cidr;
        } catch (error) {
          entry.error = error;
        }
        return entry;
      }),
  );
}

export type AuditRecord = {
  id: string;
  time: string;
  actor: string;
  operation: string;
  resource: string;
  requestId: string;
  sourceAddress?: string;
  outcome: "succeeded" | "failed" | "denied";
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
};
export type AuditLogExplorerProps = RootProps & {
  records: AuditRecord[];
  urlPrefix?: string;
  filterControls?: readonly (keyof AuditFilters)[];
  /** Host-filtered rows for the current one-based page. Filter dates are UTC days. */
  paging?: {
    page: number;
    pageCount?: number;
    hasNext?: boolean;
    onQueryChange: (query: { filters: AuditFilters; page: number }) => void;
  };
  canExport?: boolean;
  onExport?: (filters: AuditFilters) => Promise<void>;
  messages?: MessageOverrides<"AuditLogExplorer">;
};
const filterKeys = [
  "actor",
  "operation",
  "resource",
  "requestId",
  "from",
  "to",
] as const;
const headings = [
  "time",
  "actor",
  "operation",
  "resource",
  "outcome",
  "details",
] as const;
function parseUtcDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const parsed = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(parsed) && new Date(parsed).toISOString().startsWith(value + "T")
    ? parsed
    : NaN;
}
function invalidDates({ from, to }: AuditFilters) {
  const first = parseUtcDay(from);
  const last = parseUtcDay(to);
  return (!!from && !Number.isFinite(first)) || (!!to && !Number.isFinite(last)) || first > last;
}
export function AuditLogExplorer({
  records,
  urlPrefix = "audit.",
  filterControls,
  paging,
  canExport,
  onExport,
  messages,
  ...host
}: AuditLogExplorerProps) {
  const { t } = useCopy("AuditLogExplorer", english.AuditLogExplorer, messages);
  const [filters, setFilters] = useState(() => readAuditFilters(""));
  const [draft, setDraft] = useState(filters);
  const [open, setOpen] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const id = useId();
  // The row action that opened the details, which gets the focus back.
  const opener = useRef<HTMLButtonElement>(null);
  const controls = filterKeys.filter((key) => !filterControls || filterControls.includes(key));
  const controlKey = controls.join(",");
  const sanitized = (next: AuditFilters) => Object.fromEntries(
    filterKeys.map((key) => [
      key,
      controls.includes(key) ? next[key].replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 512) : "",
    ]),
  ) as AuditFilters;
  const onQueryChange = useRef(paging?.onQueryChange);
  const currentPage = useRef(paging?.page ?? 1);
  useEffect(() => {
    onQueryChange.current = paging?.onQueryChange;
    currentPage.current = paging?.page ?? 1;
  }, [paging?.onQueryChange, paging?.page]);
  useEffect(() => {
    const restore = (page: number, starting = false) => {
      const next = sanitized(readAuditFilters(location.search, urlPrefix));
      // People can type before this runs for the first time. Keep that text.
      if (!starting || filterKeys.some((key) => next[key] !== filters[key])) {
        setFilters(next);
        setDraft(next);
      }
      setOpen("");
      if (!invalidDates(next)) onQueryChange.current?.({ filters: next, page });
    };
    const popstate = () => restore(1);
    restore(currentPage.current, true);
    window.addEventListener("popstate", popstate);
    return () => window.removeEventListener("popstate", popstate);
  }, [urlPrefix, controlKey]);
  function change(draft: AuditFilters) {
    const next = sanitized(draft);
    const url = new URL(location.href);
    url.search = writeAuditFilters(url.search, next, urlPrefix);
    history.pushState(history.state, "", url);
    setFilters(next);
    setDraft(next);
    setOpen("");
    if (!invalidDates(next)) onQueryChange.current?.({ filters: next, page: 1 });
  }
  const from = parseUtcDay(filters.from);
  const to = parseUtcDay(filters.to);
  const invalid = invalidDates(filters);
  const shown = invalid
    ? []
    : paging
      ? records
      : records.filter((record) => {
          const time = Date.parse(record.time);
          return (
            (!Number.isFinite(from) || time >= from) &&
            (!Number.isFinite(to) || time < to + 86400000) &&
            (["actor", "operation", "resource", "requestId"] as const).every(
              (k) =>
                record[k].toLowerCase().includes(filters[k].trim().toLowerCase()),
            )
          );
        });
  const active = shown.find((record) => record.id === open);
  // The range is shown under the field that is there to correct it.
  const dateField = controls.includes("to") ? "to" : "from";
  return (
    <div
      {...rootAttributes(host, "audit-log-explorer", "nf-box nf-life nf-audit")}
    >
      <form
        className="nf-stack"
        onSubmit={(e) => {
          e.preventDefault();
          change(draft);
        }}
      >
        <div className="nf-audit-filters">
          {controls.map((key) => (
            <Field
              key={key}
              label={t(key)}
              error={
                invalid && key === dateField ? t("invalidRange") : undefined
              }
            >
              <TextInput
                type={key === "from" || key === "to" ? "date" : "text"}
                value={draft[key]}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
              />
            </Field>
          ))}
        </div>
        <div className="nf-row nf-audit-actions">
          <Button onClick={() => change(readAuditFilters(""))}>
            {t("clear")}
          </Button>
          <Button type="submit" tone="primary">
            {t("apply")}
          </Button>
        </div>
      </form>
      <div className="nf-editor-head">
        <LiveMessage className="nf-supporting">
          {t("matching", { count: shown.length })}
        </LiveMessage>
        {canExport && onExport && (
          <Button
            size="small"
            isLoading={exporting}
            disabled={invalid}
            onClick={async () => {
              setExporting(true);
              setExportError(false);
              try {
                await onExport(filters);
              } catch {
                setExportError(true);
              } finally {
                setExporting(false);
              }
            }}
          >
            {t("export")}
          </Button>
        )}
      </div>
      {exportError && (
        <Notice role="alert" tone="danger">
          {t("exportFailed")}
        </Notice>
      )}
      <div className="nf-overflow">
        <table aria-label={t("label")} className="nf-row-actions">
          <thead>
            <tr>
              {headings.map((key) => (
                <th scope="col" key={key}>
                  {t(key)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} data-current={open === r.id || undefined}>
                <td>
                  <Timestamp value={r.time} />
                </td>
                <td>{r.actor}</td>
                <td>{r.operation}</td>
                <td>{r.resource}</td>
                <td>
                  <StatusIndicator
                    status={r.outcome === "succeeded" ? "success" : "danger"}
                  >
                    {t(r.outcome)}
                  </StatusIndicator>
                </td>
                <td>
                  <Button
                    size="small"
                    className="nf-quiet"
                    aria-label={t("inspect", { request: r.requestId })}
                    aria-expanded={open === r.id}
                    aria-controls={open === r.id ? id : undefined}
                    iconEnd={<Icon name="more" />}
                    onClick={(e) => {
                      opener.current = e.currentTarget;
                      setOpen(open === r.id ? "" : r.id);
                    }}
                  >
                    {t("inspectAction")}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && !invalid && (
          <EmptyState title={t("empty")} description={t("emptyHint")} />
        )}
      </div>
      {active && (
        <section
          id={id}
          aria-label={t("eventDetails")}
          className="nf-audit-details nf-flat"
        >
          <div className="nf-editor-head">
            <strong>
              {active.operation} · {active.resource}
            </strong>
            <IconButton
              icon="remove"
              className="nf-quiet"
              tip={t("closeDetails")}
              label={t("closeDetails")}
              onClick={() => {
                setOpen("");
                opener.current?.focus();
              }}
            />
          </div>
          <div className="nf-facts nf-supporting">
            <span>{t("request", { request: active.requestId })}</span>
            <span>
              {t("source", {
                address: active.sourceAddress ?? t("sourceUnavailable"),
              })}
            </span>
          </div>
          {active.before || active.after ? (
            <DiffViewer
              before={active.before ?? {}}
              after={active.after ?? {}}
            />
          ) : (
            <div className="nf-supporting">{t("noChanges")}</div>
          )}
        </section>
      )}
      {paging && !invalid && (
        <Pagination
          page={paging.page}
          pageCount={paging.pageCount}
          hasNext={paging.hasNext}
          onPageChange={(page) => {
            setOpen("");
            paging.onQueryChange({ filters, page });
          }}
        />
      )}
    </div>
  );
}
