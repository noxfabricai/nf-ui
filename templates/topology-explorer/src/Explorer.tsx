"use client";
import { useCallback, useMemo, useRef } from "react";
import {
  Checkbox,
  DependencyGraph,
  EmptyState,
  Field,
  PageHeader,
  Panel,
  Select,
  Skeleton,
} from "@noxfabric/ui";
import type { TopologyAdapter } from "./adapter";
import { Inspector } from "./Inspector";
import { ResourceList } from "./ResourceList";
import { LoadError, useLoad } from "./shell/load";
import { hrefWith, navigate, useSearch } from "./shell/url";
import styles from "./Explorer.module.css";

export type ExplorerProps = {
  adapter: TopologyAdapter;
  /** At least one. The list comes from your session, not from the URL. */
  environments: string[];
};

/** The tree, the inspector and the graph share the resource in the URL. */
export function Explorer({ adapter, environments }: ExplorerProps) {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const environment =
    environments.find((name) => name === params.get("environment")) ??
    environments[0];
  const hasImpact = params.has("impact");

  const panel = useRef<HTMLElement>(null);
  const graph = useLoad(
    useCallback(
      async (signal) => ({
        environment,
        resources: await adapter.getGraph({ environment }, { signal }),
      }),
      [adapter, environment],
    ),
  );
  const { data, error, isLoading } = graph;
  // While a new environment loads, the graph of the last one is not its graph.
  const resources =
    data?.environment === environment ? data.resources : undefined;
  // The graph always has a selection, so the inspector shows the same one.
  const selected = params.get("resource") ?? resources?.[0]?.id ?? "";
  const proposed = useMemo(
    () => (hasImpact && selected ? [selected] : []),
    [hasImpact, selected],
  );
  const select = (id: string) => navigate(hrefWith(search, { resource: id }));

  return (
    <>
      <PageHeader
        title="Topology"
        description="Find a resource, and see what it depends on and what depends on it."
        actions={
          <Field label="Environment">
            <Select
              value={environment}
              onChange={(event) =>
                navigate(
                  hrefWith(search, {
                    environment: event.target.value,
                    resource: "",
                  }),
                )
              }
            >
              {environments.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </Select>
          </Field>
        }
      />
      <div className={styles.columns}>
        <ResourceList
          key={environment}
          adapter={adapter}
          environment={environment}
          selected={selected}
          onSelect={select}
        />
        <Inspector
          adapter={adapter}
          environment={environment}
          id={selected}
          isPending={!selected && isLoading}
          resources={resources}
        />
      </div>
      <Panel
        ref={panel}
        tabIndex={-1}
        aria-label="Dependencies"
        aria-busy={isLoading}
        title="Dependencies"
        description="Arrows run from a resource to the ones that depend on it."
        actions={
          <Checkbox
            label="Show impact of a change"
            checked={hasImpact}
            onChange={(event) =>
              navigate(
                hrefWith(search, { impact: event.target.checked ? 1 : "" }),
              )
            }
          />
        }
      >
        {error !== undefined ? (
          <LoadError
            title="Could not load dependencies"
            loaded={graph}
            focusRef={panel}
          />
        ) : !resources ? (
          <Skeleton label="Loading dependencies" className={styles.graph} />
        ) : resources.length ? (
          <DependencyGraph
            resources={resources}
            selected={selected}
            onSelect={({ id }) => select(id)}
            proposed={proposed}
          />
        ) : (
          <EmptyState
            title="No dependencies yet"
            description="The graph appears here with the first resource."
          />
        )}
      </Panel>
    </>
  );
}
