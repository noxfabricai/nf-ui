"use client";

import { useEffect, useState } from "react";
import * as english from "./catalog.js";
import { Timestamp, useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, StatusIndicator } from "./primitives.js";
import {
  readAuditFilters,
  reviewNetworks,
  writeAuditFilters,
  type AuditFilters,
} from "./governance-models.js";
import { DiffViewer } from "./configuration.js";

export type NetworkAllowlistEditorProps = {
  networks: string[];
  onConfirm: (networks: string[]) => void | Promise<void>;
  messages?: MessageOverrides<"NetworkAllowlistEditor">;
};
export function NetworkAllowlistEditor({
  networks,
  onConfirm,
  messages,
}: NetworkAllowlistEditorProps) {
  const { t, describe } = useCopy(
    "NetworkAllowlistEditor",
    english.NetworkAllowlistEditor,
    messages,
  );
  const [draft, setDraft] = useState(networks.join("\n"));
  const [reviewed, setReviewed] = useState<string[]>();
  const [message, setMessage] = useState<"" | "confirmed" | "failed">("");
  const [invalid, setInvalid] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const baseline = JSON.stringify(networks);
  useEffect(() => {
    setDraft(networks.join("\n"));
    setReviewed(undefined);
    setMessage("");
    setInvalid(null);
  }, [baseline]);
  // The ranges were valid when they were stored, so this cannot throw.
  const preview = reviewed && reviewNetworks(reviewed, t);
  function review() {
    setInvalid(null);
    setMessage("");
    const ranges = draft
      .split(/[\n,]+/)
      .map((x) => x.trim())
      .filter(Boolean);
    try {
      reviewNetworks(ranges);
      setReviewed(ranges);
    } catch (error) {
      setReviewed(undefined);
      setInvalid(error);
    }
  }
  async function confirm() {
    if (!preview || preview.issues.length || busy) return;
    setBusy(true);
    setMessage("");
    setInvalid(null);
    try {
      await onConfirm(preview.networks);
      setReviewed(undefined);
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
  const added = preview?.networks.filter((n) => !previous.has(n)) ?? [];
  const removed = [...previous].filter((n) => !preview?.networks.includes(n));
  const list = (ranges: string[]) => ranges.join(", ") || t("none");
  return (
    <div className="nf-box nf-stack nf-life">
      <label>
        {t("ranges")}{" "}
        <textarea
          aria-label={t("label")}
          rows={5}
          value={draft}
          disabled={busy}
          onChange={(e) => {
            setDraft(e.target.value);
            setReviewed(undefined);
            setInvalid(null);
            setMessage("");
          }}
        />
      </label>
      <div>
        <Button disabled={busy} onClick={review}>
          {t("preview")}
        </Button>
      </div>
      {!!invalid && <p role="alert">{describe(invalid)}</p>}
      {message && (
        <p role={message === "failed" ? "alert" : "status"}>{t(message)}</p>
      )}
      {preview && (
        <div className="nf-stack">
          {preview.unrestricted && <p role="alert">{t("unrestricted")}</p>}
          {preview.issues.map((issue, i) => (
            <div role="alert" key={i}>
              {issue}
            </div>
          ))}
          <div>{t("added", { ranges: list(added) })}</div>
          <div>{t("removed", { ranges: list(removed) })}</div>
          <div>{t("normalized", { ranges: list(preview.networks) })}</div>
          <div>
            <Button
              tone="primary"
              isLoading={busy}
              disabled={!!preview.issues.length}
              onClick={confirm}
            >
              {t("confirm")}
            </Button>
          </div>
        </div>
      )}
    </div>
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
export type AuditLogExplorerProps = {
  records: AuditRecord[];
  urlPrefix?: string;
  canExport?: boolean;
  onExport?: (filters: AuditFilters) => Promise<void>;
  messages?: MessageOverrides<"AuditLogExplorer">;
};
const filterKeys = [
  "actor",
  "from",
  "to",
  "operation",
  "resource",
  "requestId",
] as const;
const headings = [
  "time",
  "actor",
  "operation",
  "resource",
  "outcome",
  "details",
] as const;
export function AuditLogExplorer({
  records,
  urlPrefix = "audit.",
  canExport,
  onExport,
  messages,
}: AuditLogExplorerProps) {
  const { t } = useCopy("AuditLogExplorer", english.AuditLogExplorer, messages);
  const [filters, setFilters] = useState(() => readAuditFilters(""));
  const [open, setOpen] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  useEffect(() => {
    const restore = () => {
      setFilters(readAuditFilters(location.search, urlPrefix));
      setOpen("");
    };
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [urlPrefix]);
  function change(next: AuditFilters, replace = false) {
    const url = new URL(location.href);
    url.search = writeAuditFilters(url.search, next, urlPrefix);
    if (replace) history.replaceState(history.state, "", url);
    else history.pushState(history.state, "", url);
    setFilters(next);
    setOpen("");
  }
  const [draft, setDraft] = useState(filters);
  useEffect(() => setDraft(filters), [filters]);
  const parseDay = (date: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(date + "T00:00:00Z") : NaN;
  const from = parseDay(filters.from),
    to = parseDay(filters.to);
  const invalid =
    (!!filters.from && !Number.isFinite(from)) ||
    (!!filters.to && !Number.isFinite(to)) ||
    from > to;
  const shown = invalid
    ? []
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
  return (
    <div className="nf-box nf-stack nf-life">
      <form
        className="nf-row"
        onSubmit={(e) => {
          e.preventDefault();
          change(draft);
        }}
      >
        {filterKeys.map((key) => (
          <label key={key}>
            {t(key)}{" "}
            <input
              aria-label={t(key)}
              type={key === "from" || key === "to" ? "date" : "text"}
              value={draft[key]}
              onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
            />
          </label>
        ))}
        <Button type="submit">{t("apply")}</Button>
        <Button onClick={() => change(readAuditFilters(""))}>
          {t("clear")}
        </Button>
      </form>
      {invalid && <p role="alert">{t("invalidRange")}</p>}
      <p role="status">{t("matching", { count: shown.length })}</p>
      {canExport && onExport && (
        <div>
          <Button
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
        </div>
      )}
      {exportError && <p role="alert">{t("exportFailed")}</p>}
      <div className="nf-overflow">
        <table aria-label={t("label")}>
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
              <tr key={r.id}>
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
                    aria-expanded={open === r.id}
                    onClick={() => setOpen(open === r.id ? "" : r.id)}
                  >
                    {t("inspect", { request: r.requestId })}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {active && (
        <section aria-label={t("eventDetails")}>
          <p>
            {t("request", { request: active.requestId })} ·{" "}
            {t("source", {
              address: active.sourceAddress ?? t("sourceUnavailable"),
            })}
          </p>
          <DiffViewer before={active.before ?? {}} after={active.after ?? {}} />
        </section>
      )}
    </div>
  );
}
