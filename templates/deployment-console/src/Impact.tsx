"use client";
import { useCallback, useMemo, useRef, useState } from "react";
import { DependencyGraph, EmptyState, Panel, Skeleton } from "@noxfabric/ui";
import type { DeploymentAdapter } from "./adapter";
import { LoadError, useLoad } from "./shell/load";
import styles from "./Deployments.module.css";

/** The services that a change of this one can affect. */
export function Impact({
  service,
  adapter,
}: {
  service: string;
  adapter: DeploymentAdapter;
}) {
  const panel = useRef<HTMLElement>(null);
  const [selected, setSelected] = useState(service);
  const loaded = useLoad(
    useCallback((signal) => adapter.listDependencies({ signal }), [adapter]),
  );
  const { data, error } = loaded;
  const proposed = useMemo(() => [service], [service]);
  return (
    <Panel
      ref={panel}
      tabIndex={-1}
      aria-label="Dependency impact"
      title="Dependency impact"
      description="A deployment or a rollback can affect everything that depends on this service."
    >
      {error !== undefined ? (
        <LoadError
          title="Could not load dependencies"
          loaded={loaded}
          focusRef={panel}
        />
      ) : !data ? (
        <Skeleton label="Loading dependencies" className={styles.block} />
      ) : data.some(({ id }) => id === service) ? (
        <DependencyGraph
          resources={data}
          selected={selected}
          onSelect={({ id }) => setSelected(id)}
          proposed={proposed}
        />
      ) : (
        <EmptyState
          title="No dependencies yet"
          description="Services that call this one appear here."
        />
      )}
    </Panel>
  );
}
