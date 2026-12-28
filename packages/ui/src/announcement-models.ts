import { isDay, isInstant } from "./format-message.js";

export type AnnouncementSeverity = "minor" | "major" | "critical";
type AnnouncementDetails = {
  /** Shared by every copy of the same event, whichever feed it comes from. */
  id: string;
  title: string;
  /** The latest update, in a sentence or two. */
  message?: string;
  severity: AnnouncementSeverity;
  /** Affected services, as people know them. */
  services: readonly string[];
  /** Affected regions. Leave it out when the event is not tied to regions. */
  regions?: readonly string[];
  /** Epoch milliseconds, or an ISO time with a zone. */
  updatedAt: number | string;
  /** Status page of the event. Unsafe URLs are not linked. */
  href?: string;
};
/** Plain data, so a server component can pass it. */
export type ServiceAnnouncement = AnnouncementDetails &
  (
    | {
        kind: "incident";
        state: "investigating" | "identified" | "monitoring" | "resolved";
        startsAt?: number | string;
        endsAt?: number | string;
      }
    | {
        kind: "maintenance";
        state: "scheduled" | "active" | "verifying" | "completed";
        /** Null while the window is not confirmed. */
        startsAt: number | string | null;
        endsAt: number | string | null;
      }
  );
/** Hides one announcement for as long as its severity stays the same. */
export type AnnouncementDismissal = Pick<
  ServiceAnnouncement,
  "id" | "severity"
>;

/** The states of each kind, in order. The last one means that it is over. */
export const announcementStates = {
  incident: ["investigating", "identified", "monitoring", "resolved"],
  maintenance: ["scheduled", "active", "verifying", "completed"],
} as const;

const rank = { minor: 1, major: 2, critical: 3 };
const rankOf = ({ severity }: ServiceAnnouncement) => rank[severity] ?? 0;
export const isFinished = ({ state }: ServiceAnnouncement) =>
  state === "resolved" || state === "completed";

/** Null when the value does not name one moment or day on every machine. */
export function readTime(value: number | string | null | undefined) {
  if (typeof value === "string" && !isDay(value) && !isInstant(value))
    return null;
  return value == null || Number.isNaN(new Date(value).getTime())
    ? null
    : value;
}
/** Epoch milliseconds. Unknown times are earlier than every known one. */
export const timeOf = (value: number | string | null | undefined) => {
  const time = readTime(value);
  return time === null ? -Infinity : new Date(time).getTime();
};
const union = (a: readonly string[] = [], b: readonly string[] = []) => [
  ...new Set([...a, ...b]),
];

/**
 * One announcement for each ID, with the most severe first and finished ones
 * last. The latest update wins. Copies of the same update, such as one from
 * each regional feed, are joined: their services and regions are added up and
 * the more severe copy supplies the rest.
 */
export function mergeAnnouncements(
  announcements: readonly ServiceAnnouncement[],
): ServiceAnnouncement[] {
  const byId = new Map<string, ServiceAnnouncement>();
  for (const next of announcements) {
    const known = byId.get(next.id);
    const age = known ? timeOf(next.updatedAt) - timeOf(known.updatedAt) : 1;
    // Two unknown times give NaN, and count as the same update.
    if (!known || age > 0) byId.set(next.id, next);
    else if (!(age < 0)) {
      const regions = union(known.regions, next.regions);
      byId.set(next.id, {
        ...(rankOf(next) > rankOf(known) ? next : known),
        services: union(known.services, next.services),
        ...(regions.length > 0 && { regions }),
      });
    }
  }
  return [...byId.values()].sort(
    (a, b) =>
      Number(isFinished(a)) - Number(isFinished(b)) || rankOf(b) - rankOf(a),
  );
}

/**
 * Splits merged announcements by what the user dismissed. A dismissal expires
 * when the severity of its announcement changes, in either direction.
 * Dismissals of announcements that are not in the list are left alone.
 */
export function applyDismissals(
  announcements: readonly ServiceAnnouncement[],
  dismissals: readonly AnnouncementDismissal[],
): { visible: ServiceAnnouncement[]; expired: AnnouncementDismissal[] } {
  const severities = new Map(announcements.map((a) => [a.id, a.severity]));
  return {
    visible: announcements.filter(
      (a) =>
        !dismissals.some((d) => d.id === a.id && d.severity === a.severity),
    ),
    expired: dismissals.filter(
      (d) => severities.has(d.id) && severities.get(d.id) !== d.severity,
    ),
  };
}
