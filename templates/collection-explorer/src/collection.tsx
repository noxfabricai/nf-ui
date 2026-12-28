"use client";
import {
  DescriptionList,
  JSONInspector,
  StatusIndicator,
  type StatusIndicatorProps,
} from "@noxfabric/ui";
import { formatDateTime, formatNumber } from "./shell/format";
import type { Collection, EmailLog } from "./types";

const statuses: Record<
  EmailLog["status"],
  { label: string; status: StatusIndicatorProps["status"] }
> = {
  delivered: { label: "Delivered", status: "success" },
  bounced: { label: "Bounced", status: "warning" },
  deferred: { label: "Deferred", status: "info" },
  failed: { label: "Failed", status: "danger" },
  queued: { label: "Queued", status: "neutral" },
};

/** The sample collection. Describe your own records in its place. */
export const emailLogCollection: Collection<EmailLog> = {
  label: "Email logs",
  description: "Every message this workspace sent. Times are in UTC.",
  getId: (log) => log.id,
  columns: [
    { field: "recipient", label: "Recipient", width: 230 },
    { field: "subject", label: "Subject", width: 210 },
    {
      field: "status",
      label: "Status",
      width: 130,
      format: { type: "status", values: statuses },
    },
    {
      field: "attempts",
      label: "Attempts",
      width: 110,
      format: { type: "number" },
    },
    { field: "sentAt", label: "Sent", width: 190, format: { type: "dateTime" } },
    { field: "id", label: "Message ID", width: 130, format: { type: "code" } },
  ],
  filterFields: {
    recipient: "text",
    domain: "text",
    subject: "text",
    status: "text",
    id: "text",
    attempts: "number",
  },
  filterHint: "Search for text, or use fields: status:bounced AND attempts>1",
  defaultSort: { field: "sentAt", ascending: false },
  actions: [{ id: "retry", label: "Retry delivery" }],
  renderDetail: (log) => (
    <>
      <h2>{log.subject}</h2>
      <DescriptionList
        items={[
          {
            term: "Status",
            description: (
              <StatusIndicator status={statuses[log.status].status}>
                {statuses[log.status].label}
              </StatusIndicator>
            ),
          },
          ...(log.reason ? [{ term: "Reason", description: log.reason }] : []),
          { term: "Recipient", description: log.recipient },
          { term: "Message ID", description: <code>{log.id}</code> },
          {
            term: "Sent",
            description: (
              <time dateTime={log.sentAt}>
                {formatDateTime(Date.parse(log.sentAt))}
              </time>
            ),
          },
          { term: "Attempts", description: formatNumber(log.attempts) },
        ]}
      />
      <JSONInspector value={log.payload} />
    </>
  ),
};
