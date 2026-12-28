import type { NotificationItem } from "@noxfabric/ui";

const site = "https://console.example.com";
const lag: NotificationItem = {
  id: "evt_9120",
  title: "Replication is behind",
  message: "Reads from the replicas can be up to 4 minutes old.",
  severity: "critical",
  source: "Managed PostgreSQL",
  occurredAt: "2026-12-28T10:42:00Z",
  resources: [
    { id: "db_1", label: "orders-primary", href: site + "/databases/db_1" },
  ],
};
/** Two feeds deliver the first event, each with one of its resources. */
export const notifications: NotificationItem[] = [
  lag,
  {
    ...lag,
    resources: [
      { id: "db_2", label: "orders-replica", href: site + "/databases/db_2" },
    ],
  },
  {
    id: "evt_9114",
    title: "Webhook endpoint keeps failing",
    message: "18 deliveries in a row returned status 503. Retries continue.",
    severity: "warning",
    source: "Webhooks",
    occurredAt: "2026-12-28T09:15:00Z",
    resources: [
      { id: "wh_7", label: "Order events", href: site + "/webhooks/wh_7" },
    ],
  },
  {
    id: "evt_9101",
    title: "Certificate expires in 14 days",
    message: "Automatic renewal failed because the DNS record is missing.",
    severity: "warning",
    source: "Domains",
    occurredAt: "2026-12-28T03:30:00Z",
    resources: [
      { id: "dom_3", label: "api.acme.dev", href: site + "/domains/dom_3" },
    ],
  },
  {
    id: "evt_9077",
    title: "Backup completed",
    severity: "info",
    source: "Managed PostgreSQL",
    occurredAt: "2026-12-27T22:05:00Z",
    read: true,
    resources: [
      { id: "db_1", label: "orders-primary", href: site + "/databases/db_1" },
    ],
  },
  {
    id: "evt_9050",
    title: "API key was rotated",
    message: "The old key stops working on Jan 3, 2027.",
    severity: "info",
    source: "API keys",
    occurredAt: "2026-12-27T14:20:00Z",
    resources: [{ id: "key_5", label: "Deploy key" }],
  },
];
/** Arrives later. */
export const arrival: NotificationItem = {
  id: "evt_9133",
  title: "Storage is almost full",
  message: "92% of 500 GB is in use.",
  severity: "critical",
  source: "Object storage",
  occurredAt: "2026-12-28T11:05:00Z",
  resources: [
    { id: "bkt_2", label: "invoice-exports", href: site + "/buckets/bkt_2" },
  ],
};
