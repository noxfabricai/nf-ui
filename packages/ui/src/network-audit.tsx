"use client";

import { useEffect, useState } from "react";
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
};
export function NetworkAllowlistEditor({
  networks,
  onConfirm,
}: NetworkAllowlistEditorProps) {
  const [draft, setDraft] = useState(networks.join("\n"));
  const [preview, setPreview] = useState<ReturnType<typeof reviewNetworks>>();
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const baseline = JSON.stringify(networks);
  useEffect(() => {
    setDraft(networks.join("\n"));
    setPreview(undefined);
    setMessage("");
    setFailed(false);
  }, [baseline]);
  function review() {
    setFailed(false);
    setMessage("");
    try {
      setPreview(
        reviewNetworks(
          draft
            .split(/[\n,]+/)
            .map((x) => x.trim())
            .filter(Boolean),
        ),
      );
    } catch (error) {
      setPreview(undefined);
      setFailed(true);
      setMessage((error as Error).message);
    }
  }
  async function confirm() {
    if (!preview || preview.issues.length || busy) return;
    setBusy(true);
    setMessage("");
    setFailed(false);
    try {
      await onConfirm(preview.networks);
      setPreview(undefined);
      setMessage("Allowlist confirmed.");
    } catch {
      setFailed(true);
      setMessage("Could not save the allowlist. Try again.");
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
  return (
    <div className="nf-box nf-stack nf-life">
      <label>
        IPv4 and IPv6 ranges{" "}
        <textarea
          aria-label="Network ranges"
          rows={5}
          value={draft}
          disabled={busy}
          onChange={(e) => {
            setDraft(e.target.value);
            setPreview(undefined);
            setMessage("");
          }}
        />
      </label>
      <div>
        <Button disabled={busy} onClick={review}>
          Preview ranges
        </Button>
      </div>
      {message && <p role={failed ? "alert" : "status"}>{message}</p>}
      {preview && (
        <div className="nf-stack">
          {preview.unrestricted && (
            <p role="alert">
              Unrestricted access · A /0 range allows every address in its IP
              family.
            </p>
          )}
          {preview.issues.map((issue, i) => (
            <div role="alert" key={i}>
              {issue}
            </div>
          ))}
          <div>Added · {added.join(", ") || "None"}</div>
          <div>Removed · {removed.join(", ") || "None"}</div>
          <div>Normalized ranges · {preview.networks.join(", ") || "None"}</div>
          <div>
            <Button
              tone="primary"
              isLoading={busy}
              disabled={!!preview.issues.length}
              onClick={confirm}
            >
              Confirm allowlist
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
};
const labels: Record<keyof AuditFilters, string> = {
  actor: "Actor",
  from: "From (UTC)",
  to: "To (UTC)",
  operation: "Operation",
  resource: "Resource",
  requestId: "Request ID",
};
export function AuditLogExplorer({
  records,
  urlPrefix = "audit.",
  canExport,
  onExport,
}: AuditLogExplorerProps) {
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
        {Object.entries(labels).map(([k, label]) => {
          const key = k as keyof AuditFilters;
          return (
            <label key={key}>
              {label}{" "}
              <input
                aria-label={label}
                type={key === "from" || key === "to" ? "date" : "text"}
                value={draft[key]}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
              />
            </label>
          );
        })}
        <Button type="submit">Apply filters</Button>
        <Button onClick={() => change(readAuditFilters(""))}>
          Clear filters
        </Button>
      </form>
      {invalid && <p role="alert">Enter a valid UTC date range.</p>}
      <p role="status">{shown.length} matching events</p>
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
            Export audit events
          </Button>
        </div>
      )}
      {exportError && <p role="alert">Could not export audit events.</p>}
      <div className="nf-overflow">
        <table aria-label="Audit events">
          <thead>
            <tr>
              {[
                "Time",
                "Actor",
                "Operation",
                "Resource",
                "Outcome",
                "Details",
              ].map((x) => (
                <th scope="col" key={x}>
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id}>
                <td>{r.time}</td>
                <td>{r.actor}</td>
                <td>{r.operation}</td>
                <td>{r.resource}</td>
                <td>
                  <StatusIndicator
                    status={r.outcome === "succeeded" ? "success" : "danger"}
                  >
                    {r.outcome}
                  </StatusIndicator>
                </td>
                <td>
                  <Button
                    aria-expanded={open === r.id}
                    onClick={() => setOpen(open === r.id ? "" : r.id)}
                  >
                    Inspect {r.requestId}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {active && (
        <section aria-label="Audit event details">
          <p>
            Request · {active.requestId} · Source ·{" "}
            {active.sourceAddress ?? "Unavailable"}
          </p>
          <DiffViewer before={active.before ?? {}} after={active.after ?? {}} />
        </section>
      )}
    </div>
  );
}
