import type { ResourceNode } from "@noxfabric/ui/models";

export type { ResourceNode };

/** A branch of the tree, such as every database. */
export type Group = { id: string; label: string };

export const healthStates = {
  healthy: { label: "Healthy", status: "success" },
  degraded: { label: "Degraded", status: "warning" },
  down: { label: "Down", status: "danger" },
} as const;
export type Health = keyof typeof healthStates;

export type Resource = {
  id: string;
  label: string;
  /** For people, such as "PostgreSQL database". */
  type: string;
  health: Health;
  region: string;
  owner: string;
  /** ISO instant. Keep instants in UTC and format them for people. */
  updatedAt: string;
  /** Leave secrets out, because it is shown as it is. */
  configuration: Record<string, unknown>;
};
