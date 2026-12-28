"use client";
import { useCallback, useMemo, useRef } from "react";
import { EmptyState, Panel, ResourceTree, Skeleton } from "@noxfabric/ui";
import type { TopologyAdapter } from "./adapter";
import { LoadError, useLoad } from "./shell/load";
import styles from "./Explorer.module.css";

/** Keeps the IDs of groups apart from the IDs of resources. */
const prefix = "group:";

/** Every resource of the environment, by group. */
export function ResourceList({
  adapter,
  environment,
  selected,
  onSelect,
}: {
  adapter: TopologyAdapter;
  environment: string;
  selected: string;
  onSelect: (id: string) => void;
}) {
  const panel = useRef<HTMLElement>(null);
  const loaded = useLoad(
    useCallback(
      (signal) => adapter.listGroups({ environment }, { signal }),
      [adapter, environment],
    ),
  );
  const { data, error } = loaded;
  const roots = useMemo(
    () =>
      data?.map(({ id, label }) => ({ id: prefix + id, label, branch: true })),
    [data],
  );
  return (
    <Panel
      ref={panel}
      tabIndex={-1}
      aria-label="Resources"
      title="Resources"
      description="Open a group, then choose a resource."
    >
      {error !== undefined ? (
        <LoadError
          title="Could not load resources"
          loaded={loaded}
          focusRef={panel}
        />
      ) : !roots ? (
        <Skeleton label="Loading resources" className={styles.block} />
      ) : roots.length ? (
        <ResourceTree
          roots={roots}
          load={(id, signal) =>
            adapter.listResources(
              { environment, group: id.slice(prefix.length) },
              { signal },
            )
          }
          value={[selected]}
          onChange={(ids) => {
            // The tree can select several. The inspector shows the new one.
            const id = ids
              .filter((item) => item !== selected && !item.startsWith(prefix))
              .at(-1);
            if (id) onSelect(id);
          }}
        />
      ) : (
        <EmptyState
          title="No resources yet"
          description="Resources of this environment appear here."
        />
      )}
    </Panel>
  );
}
