"use client";

import { useId, useRef, useState } from "react";
import * as english from "./catalog.js";
import { Timestamp, useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, StatusIndicator } from "./primitives.js";
import { DiffViewer } from "./configuration.js";
import { keepFocus } from "./focus.js";
import { Field, TextArea } from "./forms.js";
import { rootAttributes, type RootProps } from "./root.js";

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
export type ApprovalPanelProps = RootProps & {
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
  messages?: MessageOverrides<"ApprovalPanel">;
};
const decisionTones = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
} as const;
/** One object, so that the diff is not computed again on every render. */
const empty = {};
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
  messages,
  ...host
}: ApprovalPanelProps) {
  const { t } = useCopy("ApprovalPanel", english.ApprovalPanel, messages);
  const [fresh, setFresh] = useState<ApprovalRequest>();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<"" | "approve" | "reject" | "refresh">("");
  const [error, setError] = useState<"" | "failed" | "refreshFailed">("");
  const [stale, setStale] = useState(false);
  const pending = useRef(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null),
    reasonField = useRef<HTMLTextAreaElement>(null),
    refreshButton = useRef<HTMLButtonElement>(null);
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
    setBusy(decision);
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
      setError("failed");
    } finally {
      pending.current = false;
      setBusy("");
    }
  }
  async function refresh() {
    if (!onRefresh || pending.current) return;
    pending.current = true;
    setBusy("refresh");
    setError("");
    try {
      const latest = await onRefresh();
      if (latest.id !== current.id) throw Error();
      setFresh(latest);
      setStale(false);
      setReason("");
    } catch {
      setError("refreshFailed");
    } finally {
      pending.current = false;
      setBusy("");
    }
  }
  const start = (work: () => Promise<void>) =>
    keepFocus(
      root.current,
      work,
      () => refreshButton.current ?? reasonField.current,
    );
  const missingReason = !!requireReason && !reason.trim();
  const required = current.requiredApprovals;
  return (
    <div
      {...rootAttributes(
        host,
        "approval-panel",
        "nf-box nf-life nf-flat nf-sections",
      )}
      ref={root}
    >
      <div className="nf-section">
        <div className="nf-section-head">
          <strong>{current.title}</strong>
          <code>{current.revision}</code>
          <span className="nf-spacer" />
          <StatusIndicator status={decisionTones[current.status] ?? "neutral"}>
            {t(current.status)}
          </StatusIndicator>
        </div>
        <div className="nf-approval-summary">
          <span>
            {t("reviewers", {
              reviewers: current.reviewers.join(", ") || t("none"),
            })}
          </span>
          <span id={id + "-approvals"}>
            {t("approvals", { count: approvals, required })}
          </span>
          {required > 0 && (
            <progress
              aria-labelledby={id + "-approvals"}
              max={required}
              value={Math.min(approvals, required)}
            />
          )}
        </div>
        {(current.before || current.after) && (
          <DiffViewer
            before={current.before ?? empty}
            after={current.after ?? empty}
          />
        )}
      </div>
      <div className="nf-section">
        <strong id={id + "-history"}>{t("history")}</strong>
        {current.history.length ? (
          <ol className="nf-decisions" aria-labelledby={id + "-history"}>
            {current.history.map((d, i) => (
              <li key={i} data-decision={d.decision}>
                <div className="nf-row">
                  <strong>{d.reviewer}</strong>
                  <span>{t(d.decision)}</span>
                  <span className="nf-supporting">
                    <Timestamp value={d.time} />
                  </span>
                </div>
                {d.reason && <div className="nf-supporting">{d.reason}</div>}
              </li>
            ))}
          </ol>
        ) : (
          <span className="nf-supporting">{t("noHistory")}</span>
        )}
      </div>
      {(active || error || (stale && onRefresh)) && (
        <div className="nf-section">
          {active && (
            <Field
              label={t("reason")}
              hint={requireReason && t("reasonHint")}
              required={requireReason}
              disabled={!!busy}
            >
              <TextArea
                ref={reasonField}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
          )}
          {error && <div role="alert">{t(error)}</div>}
          {active && (
            <div className="nf-dialog-footer">
              {(["reject", "approve"] as const).map((decision) => (
                <Button
                  key={decision}
                  tone={decision === "approve" ? "primary" : "danger"}
                  isLoading={busy === decision}
                  disabled={!!busy || missingReason}
                  onClick={() => start(() => decide(decision))}
                >
                  {t(decision)}
                </Button>
              ))}
            </div>
          )}
          {stale && onRefresh && (
            <div className="nf-dialog-footer">
              <Button
                ref={refreshButton}
                isLoading={busy === "refresh"}
                onClick={() => start(refresh)}
              >
                {t("refresh")}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
