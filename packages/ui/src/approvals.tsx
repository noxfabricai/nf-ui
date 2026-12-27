"use client";

import { useRef, useState } from "react";
import { Button, StatusIndicator } from "./primitives.js";
import { DiffViewer } from "./configuration.js";

export type ApprovalDecision = {
  reviewer: string;
  decision: "approved" | "rejected";
  time: string;
  reason?: string;
};
export type ApprovalRequest = {
  id: string;
  title: string;
  revision: string;
  status: "pending" | "approved" | "rejected";
  reviewers: string[];
  requiredApprovals: number;
  history: ApprovalDecision[];
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
};
export type ApprovalPanelProps = {
  request: ApprovalRequest;
  canDecide?: boolean;
  requireReason?: boolean;
  onDecide: (input: {
    id: string;
    revision: string;
    decision: "approve" | "reject";
    reason: string;
  }) => Promise<ApprovalRequest>;
  onRefresh?: () => Promise<ApprovalRequest>;
};
export function ApprovalPanel(props: ApprovalPanelProps) {
  return (
    <ApprovalReview
      key={JSON.stringify([
        props.request.id,
        props.request.revision,
        props.request.status,
      ])}
      {...props}
    />
  );
}
function ApprovalReview({
  request,
  canDecide,
  requireReason,
  onDecide,
  onRefresh,
}: ApprovalPanelProps) {
  const [fresh, setFresh] = useState<ApprovalRequest>();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const pending = useRef(false);
  const current = fresh ?? request;
  const approvals = new Set(
    current.history
      .filter((d) => d.decision === "approved")
      .map((d) => d.reviewer),
  ).size;
  const active = canDecide && current.status === "pending" && !stale;
  async function decide(decision: "approve" | "reject") {
    if (!active || pending.current || (requireReason && !reason.trim())) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const updated = await onDecide({
        id: current.id,
        revision: current.revision,
        decision,
        reason: reason.trim(),
      });
      if (updated.id !== current.id || updated.revision === current.revision)
        throw Error();
      setFresh(updated);
      setReason("");
    } catch {
      setStale(true);
      setError(
        "Decision could not be recorded. Refresh the request before trying again.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function refresh() {
    if (!onRefresh || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const latest = await onRefresh();
      if (latest.id !== current.id) throw Error();
      setFresh(latest);
      setStale(false);
      setReason("");
    } catch {
      setError("Could not refresh this request.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="nf-box nf-stack nf-life">
      <div className="nf-row">
        <strong>{current.title}</strong>
        <code>{current.revision}</code>
        <StatusIndicator
          status={
            current.status === "pending"
              ? "warning"
              : current.status === "approved"
                ? "success"
                : "danger"
          }
        >
          {current.status}
        </StatusIndicator>
      </div>
      <p>
        Reviewers · {current.reviewers.join(", ") || "None"} · Approvals ·{" "}
        {approvals} / {current.requiredApprovals}
      </p>
      {(current.before || current.after) && (
        <DiffViewer before={current.before ?? {}} after={current.after ?? {}} />
      )}
      <ul aria-label="Decision history">
        {current.history.map((d, i) => (
          <li key={i}>
            {d.reviewer} · {d.decision} · {d.time}
            {d.reason && " · " + d.reason}
          </li>
        ))}
      </ul>
      {active && (
        <div className="nf-stack">
          <label>
            Decision reason{" "}
            <textarea
              value={reason}
              required={requireReason}
              disabled={busy}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <div className="nf-row">
            <Button
              tone="primary"
              disabled={busy || (requireReason && !reason.trim())}
              onClick={() => decide("approve")}
            >
              Approve
            </Button>
            <Button
              tone="danger"
              disabled={busy || (requireReason && !reason.trim())}
              onClick={() => decide("reject")}
            >
              Reject
            </Button>
          </div>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {stale && onRefresh && (
        <div>
          <Button isLoading={busy} onClick={refresh}>
            Refresh request
          </Button>
        </div>
      )}
    </div>
  );
}
