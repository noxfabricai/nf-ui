"use client";
import { useCallback, useRef } from "react";
import {
  Breadcrumbs,
  DescriptionList,
  EmptyState,
  LinkButton,
  Notice,
  OperationsCenter,
  PageHeader,
  Panel,
  Skeleton,
  StatusIndicator,
} from "@noxfabric/ui";
import type { ProvisioningAdapter } from "./adapter";
import { formatDateTime, formatNumber } from "./shell/format";
import { LoadError, useLoad } from "./shell/load";
import { AppLink, hrefWith, useSearch } from "./shell/url";
import { resourceStates, type Job, type ResourceDetail } from "./types";
import styles from "./Provisioning.module.css";

/** One resource. The link works while it is created and after that. */
export function ResourcePage({
  id,
  adapter,
}: {
  id: string;
  adapter: ProvisioningAdapter;
}) {
  const search = useSearch();
  const list = hrefWith(search, { resource: "" });
  const root = useRef<HTMLElement>(null);
  const loaded = useLoad(
    useCallback(
      (signal) => adapter.getResource(id, { signal }),
      [adapter, id],
    ),
  );
  const { data, error, reload } = loaded;
  const state = data && resourceStates[data.summary.state];
  return (
    <>
      <PageHeader
        title={data?.summary.name ?? "Resource"}
        description={<code>{id}</code>}
        breadcrumbs={
          <Breadcrumbs
            linkComponent={AppLink}
            items={[
              { id: "resources", label: "Resources", href: list },
              { id: "resource", label: data?.summary.name ?? id },
            ]}
          />
        }
        meta={
          state && (
            <StatusIndicator status={state.status}>
              {state.label}
            </StatusIndicator>
          )
        }
      />
      <Panel
        ref={root}
        tabIndex={-1}
        aria-label="Creation"
        title="Creation"
        description="The stages run one after the other, also when you leave this page."
      >
        {error !== undefined ? (
          <LoadError
            title="Could not load this resource"
            loaded={loaded}
            focusRef={root}
          />
        ) : data === undefined ? (
          <Skeleton label="Loading the resource" className={styles.block} />
        ) : data === null ? (
          <EmptyState
            title="Resource not found"
            description="The ID is wrong, or the resource was deleted."
            actions={
              <LinkButton linkComponent={AppLink} href={list}>
                View all resources
              </LinkButton>
            }
          />
        ) : (
          <Creation
            detail={data}
            adapter={adapter}
            onChange={reload}
            onRetry={() => root.current?.focus()}
          />
        )}
      </Panel>
      {data && (
        <Panel title="Settings" description="What you reviewed. Times are in UTC.">
          <DescriptionList
            items={[
              { term: "Type", description: data.summary.kind },
              { term: "Region", description: <code>{data.summary.region}</code> },
              ...data.settings.map(({ label, value }) => ({
                term: label,
                description: value,
              })),
              {
                term: "Estimated cost",
                description:
                  formatNumber(data.summary.monthlyCost, {
                    style: "currency",
                    currency: "USD",
                  }) + " per month",
              },
              {
                term: "Created",
                description: formatDateTime(Date.parse(data.summary.createdAt)),
              },
              { term: "Created by", description: data.createdBy },
            ]}
          />
        </Panel>
      )}
    </>
  );
}

function Creation({
  detail: { summary, stageIds },
  adapter,
  onChange,
  onRetry,
}: {
  detail: ResourceDetail;
  adapter: ProvisioningAdapter;
  /** Called when the creation has ended, and when it runs again. */
  onChange: () => void;
  onRetry: () => void;
}) {
  const isRunning = useRef(summary.state === "creating");
  const last = stageIds.at(-1);
  const subscribe = useCallback(
    (id: string, update: (stage: Job) => void) =>
      adapter.subscribeToStage(id, (stage) => {
        update(stage);
        const hasEnded =
          stage.state === "failed" ||
          (id === last && stage.state === "completed");
        if (!hasEnded || !isRunning.current) return;
        isRunning.current = false;
        onChange();
      }),
    [adapter, last, onChange],
  );
  return (
    <div className={styles.stack}>
      {summary.state === "failed" && (
        <Notice tone="danger" title="A stage failed">
          The stages before it are done. Retry it to go on from there.
        </Notice>
      )}
      <OperationsCenter
        ids={stageIds}
        subscribe={subscribe}
        retry={async (id) => {
          await adapter.retryStage(id);
          isRunning.current = true;
          onChange();
          // The button goes away with the failure.
          onRetry();
        }}
      />
    </div>
  );
}
