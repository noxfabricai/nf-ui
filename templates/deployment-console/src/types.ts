import type { Job } from "@noxfabric/ui";
import type { ChangePlan, ResourceNode } from "@noxfabric/ui/models";

export type { ChangePlan, Job, ResourceNode };

export const serviceStates = {
  live: { label: "Live", status: "success" },
  deploying: { label: "Deploying", status: "info" },
  failed: { label: "Failed", status: "danger" },
} as const;
export type ServiceState = keyof typeof serviceStates;

export type ServiceSummary = {
  id: string;
  label: string;
  state: ServiceState;
  /** The revision that receives the traffic, or is about to. */
  revision: string;
  /** ISO instant. Keep instants in UTC and format them for people. */
  deployedAt: string;
  deployedBy: string;
};

export type Revision = {
  id: string;
  summary: string;
  commit: string;
  author: string;
  /** ISO instant. */
  createdAt: string;
  /** Leave secrets out. Sensitive names are also masked in the comparison. */
  config: Record<string, unknown>;
};

export type Deployment = {
  /** Changes with every deployment and rollback. */
  id: string;
  service: ServiceSummary;
  /** Newest first, with the current one. */
  revisions: Revision[];
  /** The stages of the latest deployment, in order. */
  stageIds: string[];
};
