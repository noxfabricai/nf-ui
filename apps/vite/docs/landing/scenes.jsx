import React, { useState } from "react";
import {
  ChangePreview,
  DataTable,
  DiffViewer,
  LiveLogViewer,
  MessageInspector,
  StatusIndicator,
  Tabs,
  TraceWaterfall,
} from "@noxfabric/ui";

/* Everything here is sample data. No scene sends a request. */

/** Looks like PageHeader. That one is an h1, and this page has its own. */
function SceneHeader({ title, description, meta }) {
  return (
    <div className="nf-page-header">
      <div>
        <div className="nf-row">
          <div className="nf-page-title">{title}</div>
          {meta}
        </div>
        <div className="nf-supporting">{description}</div>
      </div>
    </div>
  );
}
const start = Date.UTC(2026, 2, 8, 6);

const deliveries = [
  { id: "msg_484", subject: "Your March invoice", to: "lee@example.org", status: "delivered" },
  { id: "msg_483", subject: "Reset your password", to: "sam@example.net", status: "delivered" },
  { id: "msg_482", subject: "Weekly usage report", to: "ops@example.com", status: "queued" },
  { id: "msg_481", subject: "Confirm your email", to: "alex@example.org", status: "failed" },
  { id: "msg_480", subject: "New sign-in from Berlin", to: "kim@example.org", status: "delivered" },
  { id: "msg_479", subject: "Your trial ends soon", to: "ana@example.net", status: "delivered" },
];
const columns = [
  { field: "id", label: "Message", format: { type: "code" }, width: 110 },
  { field: "subject", label: "Subject", width: 210 },
  {
    field: "status",
    label: "Status",
    width: 150,
    format: {
      type: "status",
      values: {
        delivered: { label: "Delivered", status: "success" },
        queued: { label: "Queued", status: "neutral" },
        failed: { label: "Webhook failed", status: "danger" },
      },
    },
  },
];
const message = {
  id: "msg_481",
  subject: "Confirm your email",
  from: "hello@example.com",
  to: "alex@example.org",
  headers: "Subject: Confirm your email",
  status: "Webhook failed",
  tone: "danger",
};
const events = ["Accepted", "Queued", "Delivered"].map((label, i) => ({
  id: "evt_" + i,
  time: start + i * 700,
  label,
  correlationId: "msg_481",
  status: "success",
  payload: { type: "message." + label.toLowerCase(), message: "msg_481" },
}));
const attempts = [1, 2].map((n) => ({
  id: "try_" + n,
  requestId: "req_9F" + n,
  time: start + 2000 + n * 4000,
  code: 504,
  durationMs: 3000,
  payload: {
    type: "message.delivered",
    attempt: n,
    message: { id: "msg_481", region: "eu-west" },
  },
  response: {
    error: { code: "upstream_timeout", afterMs: 3000, retryable: true },
    trace: "trace_7C2",
  },
}));

export function Inspect() {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <>
        <SceneHeader title="Messages" description="Last hour, production" />
        <DataTable
          label="Messages"
          mode="unpaged"
          rows={deliveries}
          rowKey="id"
          columns={columns}
          onOpen={() => setOpen(true)}
        />
      </>
    );
  return (
    <>
      <SceneHeader title="msg_481" description="Delivered, but the webhook did not answer" />
      <MessageInspector
        message={message}
        events={events}
        attempts={attempts}
        tabs={["overview", "payload", "webhooks"]}
      />
    </>
  );
}

const span = (id, parentId, label, from, durationMs, metadata, failed) => ({
  id,
  parentId,
  label,
  start: from,
  durationMs,
  metadata,
  failed,
});
const spans = [
  span("job", undefined, "Send webhook", 0, 3042, { attempt: 2, queue: "webhooks" }, true),
  span("load", "job", "Load endpoint", 6, 14, { cache: "hit" }),
  span("sign", "job", "Sign payload", 22, 9, { algorithm: "hmac-sha256" }),
  span(
    "post",
    "job",
    "POST /hooks/mail",
    34,
    3000,
    { host: "hooks.example.org", timeoutMs: 3000, result: "timeout" },
    true,
  ),
  span("wait", "post", "Wait for response", 92, 2942, { bytes: 0 }, true),
];
const records = [
  [0, "info", "Picked up msg_481, attempt 2 of 2"],
  [34, "info", "POST hooks.example.org/hooks/mail"],
  [1034, "warn", "No response after 1000 ms"],
  [2034, "warn", "No response after 2000 ms"],
  [3034, "error", "Webhook timeout after 3000 ms", { request: "req_9F2", setting: "TIMEOUT_MS", value: 3000, slowestReplyMs: 4180 }],
  [3042, "info", "Gave up on msg_481, no retries left"],
].map(([after, level, text, data], i) => ({
  id: String(i),
  time: start + 10000 + after,
  level,
  message: text,
  data,
}));
function subscribe(sink) {
  sink.append(records);
  return () => {};
}
export function Trace() {
  return (
    <>
      <SceneHeader title="trace_7C2" description="Webhook for msg_481, second attempt" />
      <Tabs
        label="Trace details"
        items={[
          { id: "trace", label: "Trace", content: <TraceWaterfall spans={spans} /> },
          { id: "logs", label: "Logs", content: <LiveLogViewer subscribe={subscribe} /> },
        ]}
      />
    </>
  );
}

const before = {
  service: "webhooks",
  replicas: 2,
  env: { MAX_RETRIES: 1, TIMEOUT_MS: 3000, WEBHOOK_SECRET: "sample-a" },
};
const after = {
  ...before,
  env: { MAX_RETRIES: 4, TIMEOUT_MS: 8000, WEBHOOK_SECRET: "sample-a" },
};
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const plan = async () => {
  await wait(500);
  return {
    id: "plan_18",
    changes: [{ resource: "webhooks", action: "update" }],
    downtimeMinutes: 0,
    monthlyDelta: 0,
    currency: "USD",
  };
};
export function Review() {
  return (
    <>
      <SceneHeader
        title="Change r18"
        description="Give slow endpoints more time"
        meta={<StatusIndicator status="info">Waiting for review</StatusIndicator>}
      />
      <div className="review">
        <DiffViewer before={before} after={after} />
        <ChangePreview
          revision="r18"
          preview={plan}
          onApply={() => wait(600)}
          actionLabel="Approve (simulated)"
          messages={{ applied: "Simulated. Nothing was deployed." }}
        />
      </div>
    </>
  );
}
