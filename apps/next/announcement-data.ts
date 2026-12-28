import type { ServiceAnnouncement } from "@noxfabric/ui";

const outage: ServiceAnnouncement = {
  id: "inc_204",
  kind: "incident",
  title: "Delayed webhook deliveries",
  message:
    "A queue is processing events slowly. No events are lost, and a fix is being rolled out.",
  severity: "major",
  state: "identified",
  services: ["Webhooks"],
  regions: ["US East"],
  startsAt: "2026-12-28T09:10:00Z",
  updatedAt: "2026-12-28T10:05:00Z",
  href: "https://status.example.com/incidents/inc_204",
};
/** Each region sends its own copy of the incident. */
export const announcements: ServiceAnnouncement[] = [
  {
    id: "mnt_88",
    kind: "maintenance",
    title: "Database upgrade",
    message: "Connections can drop for up to 30 seconds. Clients reconnect.",
    severity: "minor",
    state: "scheduled",
    services: ["Managed PostgreSQL"],
    regions: ["Europe West"],
    startsAt: "2027-01-10T22:00:00Z",
    endsAt: "2027-01-11T01:00:00Z",
    updatedAt: "2026-12-27T15:30:00Z",
    href: "https://status.example.com/maintenance/mnt_88",
  },
  outage,
  { ...outage, services: ["Webhooks", "Email API"], regions: ["Europe West"] },
  {
    id: "inc_203",
    kind: "incident",
    title: "Failed sign-ins with SSO",
    message: "Sign-in works again for every organization.",
    severity: "critical",
    state: "resolved",
    services: ["Console"],
    startsAt: "2026-12-28T06:40:00Z",
    endsAt: "2026-12-28T07:25:00Z",
    updatedAt: "2026-12-28T08:00:00Z",
    href: "https://status.example.com/incidents/inc_203",
  },
];
/** The next update of the incident, which makes it critical. */
export const escalated: ServiceAnnouncement[] = [
  ...announcements,
  {
    ...outage,
    severity: "critical",
    message: "New events are now queued in every region.",
    services: ["Webhooks", "Email API"],
    regions: ["US East", "Europe West", "Asia Pacific"],
    updatedAt: "2026-12-28T10:40:00Z",
  },
];
