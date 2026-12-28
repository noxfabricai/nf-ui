import type { StatusIndicatorProps } from "@noxfabric/ui";
import type { ResourceKind, ResourceStatus } from "./types";

/** Used on the server and in the browser, so both render the same text. */
export const locale = "en-US";
export const timeZone = "UTC";

export const kindLabels: Record<ResourceKind, string> = {
  compute: "Compute",
  database: "Database",
  cache: "Cache",
  queue: "Queue",
  storage: "Storage",
};

export const statuses: Record<
  ResourceStatus,
  { label: string; status: StatusIndicatorProps["status"] }
> = {
  running: { label: "Running", status: "success" },
  degraded: { label: "Degraded", status: "warning" },
  provisioning: { label: "Provisioning", status: "info" },
  stopped: { label: "Stopped", status: "neutral" },
};

export const formatCost = (value: number) =>
  new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }).format(
    value,
  );
/** The same form as the dateTime columns of DataTable. */
export const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
    timeZoneName: "short",
  }).format(new Date(value));
