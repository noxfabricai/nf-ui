import { timeOf } from "./announcement-models.js";
import { isDay } from "./format-message.js";
import { localTime } from "./observability.js";

export type NotificationSeverity = "critical" | "warning" | "info";
export type NotificationResource = {
  id: string;
  label: string;
  /** Page of the resource. Unsafe URLs are not linked. */
  href?: string;
};
/** Plain data, so a server component can pass it. */
export type NotificationItem = {
  /** Shared by every copy of the same event, whichever feed it comes from. */
  id: string;
  title: string;
  message?: string;
  severity: NotificationSeverity;
  /** The service that sent it, as people know it. */
  source: string;
  /** Epoch milliseconds, or an ISO time with a zone. */
  occurredAt: number | string;
  /** From your storage. Missing means unread. */
  read?: boolean;
  /** What the event affects. */
  resources?: readonly NotificationResource[];
};
export type NotificationGrouping = "severity" | "source" | "time";

export const severities = ["critical", "warning", "info"] as const;
/** Severities that the library does not know come last. */
const orderOf = (severity: string) => {
  const at = (severities as readonly string[]).indexOf(severity);
  return at < 0 ? severities.length : at;
};
const joinResources = (
  a: readonly NotificationResource[] = [],
  b: readonly NotificationResource[] = [],
) => [...a, ...b.filter(({ id }) => !a.some((known) => known.id === id))];

/**
 * One notification for each ID, with the latest first. When an event happens
 * again, its latest copy wins with the read state of that copy. Copies with the
 * same time are one delivery that arrived twice: they are read when any of them
 * is, their resources are added up and the more severe copy supplies the rest.
 */
export function mergeNotifications(
  notifications: readonly NotificationItem[],
): NotificationItem[] {
  const byId = new Map<string, NotificationItem>();
  for (const next of notifications) {
    const known = byId.get(next.id);
    const age = known ? timeOf(next.occurredAt) - timeOf(known.occurredAt) : 1;
    // Two unknown times give NaN, and count as the same delivery.
    if (!known || age > 0) byId.set(next.id, next);
    else if (!(age < 0)) {
      const resources = joinResources(known.resources, next.resources);
      byId.set(next.id, {
        ...(orderOf(next.severity) < orderOf(known.severity) ? next : known),
        read: !!(known.read || next.read),
        ...(resources.length > 0 && { resources }),
      });
    }
  }
  const times = new Map(
    [...byId.values()].map((item) => [item.id, timeOf(item.occurredAt)]),
  );
  return [...byId.values()].sort(
    (a, b) => times.get(b.id)! - times.get(a.id)! || 0,
  );
}

export type NotificationGroup = {
  /** A severity, a source, or a day such as 2026-12-28. Empty without a time. */
  key: string;
  items: NotificationItem[];
};
/** Expects merged notifications, and keeps their order inside each group. */
export function groupNotifications(
  notifications: readonly NotificationItem[],
  by: NotificationGrouping,
  timeZone: string,
  locale: string,
): NotificationGroup[] {
  const keyOf = ({ severity, source, occurredAt }: NotificationItem) => {
    if (by === "severity") return severity;
    if (by === "source") return source;
    if (isDay(occurredAt)) return String(occurredAt);
    const time = timeOf(occurredAt);
    return time === -Infinity ? "" : localTime(time, timeZone).slice(0, 10);
  };
  const groups = new Map<string, NotificationItem[]>();
  for (const item of notifications) {
    const key = keyOf(item);
    const items = groups.get(key);
    if (items) items.push(item);
    else groups.set(key, [item]);
  }
  return [...groups]
    .map(([key, items]) => ({ key, items }))
    .sort((a, b) =>
      by === "severity"
        ? orderOf(a.key) - orderOf(b.key)
        : by === "source"
          ? a.key.localeCompare(b.key, locale)
          : // The latest day first. The empty key of unknown times ends up last.
            Number(a.key < b.key) - Number(a.key > b.key),
    );
}
