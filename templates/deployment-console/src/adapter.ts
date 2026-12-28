import * as fixtures from "./fixtures";
import { wait, type Source } from "./shell/sample";
import type {
  ChangePlan,
  Deployment,
  Job,
  ResourceNode,
  ServiceSummary,
} from "./types";

type Options = { signal?: AbortSignal };

export type RollbackParams = { service: string; from: string; to: string };

/**
 * The boundary between the console and your backend.
 *
 * - Check on the server that the session can read and change the service.
 * - Forward `signal` to fetch, so a new page cancels the reads of the old one.
 * - Throw an Error to show its message, with a way to try again.
 */
export type DeploymentAdapter = {
  listServices(options?: Options): Promise<ServiceSummary[]>;
  /** Null when there is no such service. */
  getDeployment(
    service: string,
    options?: Options,
  ): Promise<Deployment | null>;
  /**
   * Sends the state of a stage at once and after every change, and returns the
   * cleanup.
   */
  subscribeToStage(id: string, update: (stage: Job) => void): () => void;
  /** What depends on what, across every service. */
  listDependencies(options?: Options): Promise<ResourceNode[]>;
  /** Changes nothing. The ID of the plan goes to `rollBack`. */
  previewRollback(
    params: RollbackParams,
    options?: Options,
  ): Promise<ChangePlan>;
  /**
   * Resolves when the rollback has started. Reject a plan that is out of date
   * or was made for another revision.
   */
  rollBack(params: RollbackParams & { planId: string }): Promise<void>;
};

/** Sample data in the memory of the page. A reload undoes the rollbacks. */
export function createInMemoryAdapter(
  source: Source = "synthetic",
): DeploymentAdapter {
  const request = async (service: string, signal?: AbortSignal) => {
    await wait(signal);
    if (source === "error")
      throw new Error(`The ${service} service could not be reached.`);
  };
  const records = source === "empty" ? [] : fixtures.deployments();
  const find = (service: string) =>
    records.find((record) => record.service === service);
  return {
    async listServices(options) {
      await request("deployment", options?.signal);
      return records.map(fixtures.summaryOf);
    },
    async getDeployment(service, options) {
      await request("deployment", options?.signal);
      const record = find(service);
      return record
        ? {
            id: record.id,
            service: fixtures.summaryOf(record),
            revisions: record.revisions,
            stageIds: fixtures.stageIdsOf(record),
          }
        : null;
    },
    subscribeToStage(id, update) {
      const record = records.find((item) => id.startsWith(item.id + ":"));
      if (!record) throw new Error("There is no such stage.");
      let timer: ReturnType<typeof setTimeout> | undefined;
      const send = () => {
        const stage = fixtures.stageOf(record, id);
        update(stage);
        if (stage.state === "queued" || stage.state === "running")
          timer = setTimeout(send, 400);
      };
      send();
      return () => clearTimeout(timer);
    },
    async listDependencies(options) {
      await request("dependency", options?.signal);
      return source === "empty" ? [] : fixtures.dependencies;
    },
    async previewRollback(params, options) {
      await request("deployment", options?.signal);
      return fixtures.plan(params);
    },
    async rollBack({ planId, ...params }) {
      await request("deployment");
      const { service, from, to } = params;
      const record = find(service);
      if (!record?.revisions.some(({ id }) => id === to))
        throw new Error(`There is no revision ${to}.`);
      if (record.current !== from || planId !== fixtures.plan(params).id)
        throw new Error("Another deployment changed this service.");
      if (to === fixtures.expiredRevision)
        throw new Error(`The image of ${to} was deleted after 90 days.`);
      fixtures.startRollback(record, to);
    },
  };
}
