import type { Job, StatusIndicatorProps } from "@noxfabric/ui";
import type { ResourceValues } from "@noxfabric/ui/models";

export type { Job, ResourceValues };

export const kinds = {
  web: "Web service",
  worker: "Background worker",
  database: "PostgreSQL database",
} as const;
export type Kind = (typeof kinds)[keyof typeof kinds];

export const resourceStates = {
  creating: { label: "Creating", status: "info" },
  running: { label: "Running", status: "success" },
  failed: { label: "Failed", status: "danger" },
} satisfies Record<
  string,
  { label: string; status: StatusIndicatorProps["status"] }
>;
export type ResourceState = keyof typeof resourceStates;

/** One row of the resource list. */
export type ResourceSummary = {
  id: string;
  name: string;
  kind: Kind;
  region: string;
  state: ResourceState;
  /** US dollars. */
  monthlyCost: number;
  /** ISO instant. Keep instants in UTC and format them for people. */
  createdAt: string;
};

export type ResourceDetail = {
  summary: ResourceSummary;
  createdBy: string;
  /** Settings in the order to show them, without passwords. */
  settings: { label: string; value: string }[];
  /** The creation steps, in the order they run. */
  stageIds: string[];
};

/** What this session can choose in the wizard. */
export type ProvisioningOptions = {
  regions: string[];
  computeSizes: string[];
  databaseSizes: string[];
  databaseVersions: string[];
};

export type CostEstimate = {
  /** Goes back with the creation, so both sides mean the same price. */
  id: string;
  /** ISO 4217 code. */
  currency: string;
  monthly: number;
  items: { label: string; monthly: number }[];
};
