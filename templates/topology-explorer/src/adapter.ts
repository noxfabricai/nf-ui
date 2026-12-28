import * as fixtures from "./fixtures";
import { wait, type Source } from "./shell/sample";
import type { Group, Resource, ResourceNode } from "./types";

type Options = { signal?: AbortSignal };

/**
 * The boundary between the explorer and your backend. The tree, the graph and
 * the inspector use the same resource IDs.
 *
 * - Check on the server that the session can read the environment.
 * - Forward `signal` to fetch, so a new selection cancels the last read.
 * - Throw an Error to show its message with a Retry button.
 */
export type TopologyAdapter = {
  /** The branches of the tree. */
  listGroups(
    params: { environment: string },
    options?: Options,
  ): Promise<Group[]>;
  /** The resources of one branch, read when it opens. */
  listResources(
    params: { environment: string; group: string },
    options?: Options,
  ): Promise<{ id: string; label: string }[]>;
  /** Every resource of the environment, and what it depends on. */
  getGraph(
    params: { environment: string },
    options?: Options,
  ): Promise<ResourceNode[]>;
  /** Null when the environment has no such resource. */
  getResource(
    params: { environment: string; id: string },
    options?: Options,
  ): Promise<Resource | null>;
};

/** Sample data in the memory of the page. */
export function createInMemoryAdapter(
  source: Source = "synthetic",
): TopologyAdapter {
  const request = async (service: string, signal?: AbortSignal) => {
    await wait(signal);
    if (source === "error")
      throw new Error(`The ${service} service could not be reached.`);
  };
  const read = (environment: string) =>
    source === "empty" ? [] : fixtures.resources(environment);
  return {
    async listGroups({ environment }, options) {
      await request("inventory", options?.signal);
      const used = new Set(read(environment).map(({ group }) => group));
      return fixtures.groups.filter(({ id }) => used.has(id));
    },
    async listResources({ environment, group }, options) {
      await request("inventory", options?.signal);
      return read(environment)
        .filter((resource) => resource.group === group)
        .map(({ id, label }) => ({ id, label }));
    },
    async getGraph({ environment }, options) {
      await request("topology", options?.signal);
      return read(environment).map(({ id, label, type, dependsOn }) => ({
        id,
        label,
        description: type,
        dependsOn,
      }));
    },
    async getResource({ environment, id }, options) {
      await request("inventory", options?.signal);
      return read(environment).find((resource) => resource.id === id) ?? null;
    },
  };
}
