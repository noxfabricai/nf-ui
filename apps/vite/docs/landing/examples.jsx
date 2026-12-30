import React, { useState } from "react";
import {
  ChartPanel,
  DataTable,
  DependencyGraph,
  NotificationCenter,
  PermissionsMatrix,
  UsageMeter,
} from "@noxfabric/ui";
import site from "./site.json";

/* Sample data. The components work, and changes stay on this page. */
const hour = 3600000;
const start = Date.UTC(2026, 2, 8);
const latency = ["Frankfurt", "Virginia"].map((label, i) => ({
  id: label,
  label,
  unit: "ms",
  points: Array.from({ length: 24 }, (_, n) => ({
    time: start + n * hour,
    value: Math.round(
      180 + i * 70 + 34 * Math.sin(n * 0.55 + i * 2) + (n > 14 && n < 18 && !i ? 120 : 0),
    ),
  })),
}));
const Latency = () => (
  <ChartPanel
    title="Webhook latency, p95"
    mode="line"
    granularity="hour"
    height={190}
    range={{ start, end: start + 24 * hour, zone: "UTC" }}
    series={latency}
    annotations={[{ time: start + 18 * hour, label: "r18 deployed" }]}
  />
);
const endpoints = [
  ["hooks.example.org", "active", 41800, 180],
  ["api.example.com", "active", 28350, 96],
  ["mail.example.net", "slow", 9120, 4180],
  ["events.example.org", "paused", 0, null],
  ["orders.example.com", "active", 17240, 141],
  ["billing.example.net", "active", 6480, 203],
  ["audit.example.org", "active", 3010, 88],
].map(([host, status, calls, p95]) => ({ host, status, calls, p95 }));
const endpointColumns = [
  { field: "host", label: "Endpoint", format: { type: "code" }, width: 190 },
  {
    field: "status",
    label: "Status",
    width: 110,
    format: {
      type: "status",
      values: {
        active: { label: "Active", status: "success" },
        slow: { label: "Slow", status: "warning" },
        paused: { label: "Paused", status: "neutral" },
      },
    },
  },
  { field: "calls", label: "Calls", format: { type: "number" }, width: 100 },
  { field: "p95", label: "p95 (ms)", format: { type: "number" }, width: 110 },
];
function Endpoints() {
  const [page, setPage] = useState(1),
    [sort, setSort] = useState(["calls", false]);
  const [id, ascending] = sort;
  const rows = [...endpoints].sort(
    (a, b) => (a[id] < b[id] ? -1 : a[id] > b[id] ? 1 : 0) * (ascending ? 1 : -1),
  );
  return (
    <DataTable
      label="Endpoints"
      rows={rows}
      rowKey="host"
      columns={endpointColumns}
      columnFeatures={[]}
      page={page}
      pageSize={5}
      onPageChange={setPage}
      sort={id}
      ascending={ascending}
      onSortChange={(...next) => {
        setSort(next);
        setPage(1);
      }}
    />
  );
}
const services = [
  { id: "database", label: "Database", dependsOn: [] },
  { id: "queue", label: "Queue", dependsOn: ["database"] },
  { id: "webhooks", label: "Webhooks", dependsOn: ["queue"] },
];
const Graph = () => <DependencyGraph resources={services} proposed={["queue"]} />;
const actions = [
  { id: "read", label: "Read" },
  { id: "write", label: "Write" },
];
const granted = [
  {
    id: "logs",
    label: "Delivery logs",
    permissions: {
      read: { state: "inherited", source: "Operators" },
      write: { state: "unavailable" },
    },
  },
  {
    id: "webhooks",
    label: "Webhooks",
    permissions: { read: { state: "granted" }, write: { state: "denied" } },
  },
  {
    id: "keys",
    label: "API keys",
    permissions: { read: { state: "granted" }, write: { state: "granted" } },
  },
];
function Access() {
  const [resources, setResources] = useState(granted);
  return (
    <PermissionsMatrix
      actions={actions}
      resources={resources}
      onEdit={({ resourceId, actionId, state }) =>
        setResources((rows) =>
          rows.map((row) =>
            row.id === resourceId
              ? { ...row, permissions: { ...row.permissions, [actionId]: { state } } }
              : row,
          ),
        )
      }
    />
  );
}
const Usage = () => (
  <div className="nf-box nf-stack">
    <UsageMeter label="Emails" used={84200} limit={100000} unit="emails" resetPeriod="month" resetsAt="2026-04-01" />
    <UsageMeter label="Webhook attempts" used={41800} limit={50000} unit="attempts" resetPeriod="month" resetsAt="2026-04-01" />
    <UsageMeter label="Log storage" used={12} limit={50} unit="GB" resetPeriod="never" />
  </div>
);
const received = [
  {
    id: "evt_9120",
    title: "Replication is behind",
    message: "Reads from the replicas can be up to 4 minutes old.",
    severity: "critical",
    source: "Managed PostgreSQL",
    occurredAt: "2026-03-08T10:42:00Z",
  },
  {
    id: "evt_9114",
    title: "Webhook endpoint keeps failing",
    message: "18 deliveries in a row returned status 503. Retries continue.",
    severity: "warning",
    source: "Webhooks",
    occurredAt: "2026-03-08T09:15:00Z",
  },
  {
    id: "evt_9077",
    title: "Backup completed",
    severity: "info",
    source: "Managed PostgreSQL",
    occurredAt: "2026-03-07T22:05:00Z",
    read: true,
  },
];
function Notifications() {
  const [items, setItems] = useState(received);
  return (
    <NotificationCenter
      headingLevel={4}
      notifications={items}
      onReadChange={(changed, read) => {
        const ids = changed.map(({ id }) => id);
        setItems((all) =>
          all.map((item) => (ids.includes(item.id) ? { ...item, read } : item)),
        );
      }}
    />
  );
}

const groups = [
  ["Observability", "See what happened, from a chart down to one log record.", Latency],
  ["Collections", "Sort, filter and page through resources, from your own server.", Endpoints],
  ["Lifecycle", "Create, compare, deploy and roll back with a review before each change.", Graph],
  ["Identity", "Show who can do what, and why. Edit roles, policies and keys.", Access],
  ["Billing", "Explain usage, cost and invoices before anyone has to ask.", Usage],
  ["Newest", "Read mail, arrange a dashboard and catch up on notifications in the console.", Notifications],
];
export function Examples() {
  return groups.map(([name, text, Example]) => (
    <article className="group" key={name}>
      <div>
        <h3>{name}</h3>
        <p>{text}</p>
        <ul>
          {site.groups[name].map((component) => (
            <li key={component}>
              <a href={"./reference.html#" + component}>{component}</a>
            </li>
          ))}
        </ul>
      </div>
      <div className="example">
        <Example />
      </div>
    </article>
  ));
}
