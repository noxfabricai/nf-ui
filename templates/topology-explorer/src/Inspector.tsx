"use client";
import { useCallback, useRef, type RefObject } from "react";
import {
  CopyButton,
  DescriptionList,
  EmptyState,
  JSONInspector,
  Panel,
  Skeleton,
  StatusIndicator,
} from "@noxfabric/ui";
import type { TopologyAdapter } from "./adapter";
import { formatDateTime } from "./shell/format";
import { LoadError, useLoad } from "./shell/load";
import { AppLink, hrefWith, useSearch } from "./shell/url";
import { healthStates, type ResourceNode } from "./types";
import styles from "./Explorer.module.css";

type InspectorProps = {
  adapter: TopologyAdapter;
  environment: string;
  /** Empty while nothing is selected. */
  id: string;
  /** The nodes of the graph. Undefined until it has loaded. */
  resources?: ResourceNode[];
};

/** The selected resource. It loads and fails on its own. */
export function Inspector({
  isPending,
  ...props
}: InspectorProps & {
  /** Whether the first selection is still to come. */
  isPending: boolean;
}) {
  const panel = useRef<HTMLElement>(null);
  const { environment, id, resources } = props;
  const node = resources?.find((resource) => resource.id === id);
  return (
    <Panel
      ref={panel}
      tabIndex={-1}
      aria-label="Inspector"
      title={node?.label ?? "Inspector"}
      description={id ? <code>{id}</code> : "Details of the selected resource."}
      actions={id && <CopyButton text={id} label="Copy resource ID" />}
    >
      {id ? (
        <Details key={environment + " " + id} {...props} focusRef={panel} />
      ) : isPending ? (
        <Skeleton label="Loading the resource" className={styles.block} />
      ) : (
        <EmptyState
          title="No resource selected"
          description="Choose one in the tree or in the graph."
        />
      )}
    </Panel>
  );
}

type FocusRef = RefObject<HTMLElement | null>;

function Details({
  adapter,
  environment,
  id,
  resources,
  focusRef,
}: InspectorProps & { focusRef: FocusRef }) {
  const loaded = useLoad(
    useCallback(
      (signal) => adapter.getResource({ environment, id }, { signal }),
      [adapter, environment, id],
    ),
  );
  const { data, error } = loaded;
  if (error !== undefined)
    return (
      <LoadError
        title="Could not load this resource"
        loaded={loaded}
        focusRef={focusRef}
      />
    );
  if (data === undefined)
    return <Skeleton label="Loading the resource" className={styles.block} />;
  if (data === null)
    return (
      <EmptyState
        title="Resource not found"
        description={`${environment} has no resource with the ID ${id}. It may have been deleted.`}
      />
    );
  const health = healthStates[data.health];
  const needs = resources?.find((node) => node.id === id)?.dependsOn ?? [];
  return (
    <div className={styles.details}>
      <DescriptionList
        items={[
          {
            term: "Health",
            description: (
              <StatusIndicator status={health.status}>
                {health.label}
              </StatusIndicator>
            ),
          },
          { term: "Type", description: data.type },
          { term: "Region", description: data.region },
          { term: "Owner", description: data.owner },
          {
            term: "Last changed",
            description: formatDateTime(Date.parse(data.updatedAt)),
          },
          {
            term: "Depends on",
            description: (
              <ResourceLinks
                nodes={resources?.filter((node) => needs.includes(node.id))}
                focusRef={focusRef}
              />
            ),
          },
          {
            term: "Used by",
            description: (
              <ResourceLinks
                nodes={resources?.filter((node) => node.dependsOn.includes(id))}
                focusRef={focusRef}
              />
            ),
          },
        ]}
      />
      <section aria-label="Configuration">
        <JSONInspector value={data.configuration} />
      </section>
    </div>
  );
}

function ResourceLinks({
  nodes,
  focusRef,
}: {
  /** Undefined when the graph has not loaded. */
  nodes?: ResourceNode[];
  focusRef: FocusRef;
}) {
  const search = useSearch();
  if (!nodes?.length) return nodes ? "Nothing" : "Unknown";
  return (
    <span className={styles.links}>
      {nodes.map(({ id, label }) => (
        <AppLink
          key={id}
          className={styles.link}
          href={hrefWith(search, { resource: id })}
          // The link goes away with the resource, so the panel gets the focus.
          onClick={() => focusRef.current?.focus({ preventScroll: true })}
        >
          {label}
        </AppLink>
      ))}
    </span>
  );
}
