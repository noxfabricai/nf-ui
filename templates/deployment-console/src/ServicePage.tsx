"use client";
import { useCallback, useRef, useState } from "react";
import {
  Breadcrumbs,
  DataTable,
  DescriptionList,
  EmptyState,
  LinkButton,
  Notice,
  OperationsCenter,
  PageHeader,
  Panel,
  Skeleton,
  StatusIndicator,
  Toast,
  type FieldColumn,
} from "@noxfabric/ui";
import type { DeploymentAdapter } from "./adapter";
import { Impact } from "./Impact";
import { Rollback } from "./Rollback";
import { formatDateTime } from "./shell/format";
import { LoadError, useLoad } from "./shell/load";
import { AppLink, hrefWith, navigate, useSearch } from "./shell/url";
import {
  serviceStates,
  type Deployment,
  type Job,
  type Revision,
} from "./types";
import styles from "./Deployments.module.css";

/** One service. The URL holds the revision to compare with the current one. */
export function ServicePage({
  service,
  adapter,
}: {
  service: string;
  adapter: DeploymentAdapter;
}) {
  const search = useSearch();
  const target = new URLSearchParams(search).get("revision") ?? "";
  const list = hrefWith(search, { service: "", revision: "" });
  const [message, setMessage] = useState("");
  const root = useRef<HTMLElement>(null);
  const loaded = useLoad(
    useCallback(
      (signal) => adapter.getDeployment(service, { signal }),
      [adapter, service],
    ),
  );
  const { data, error, reload } = loaded;
  const state = data && serviceStates[data.service.state];
  return (
    <>
      <PageHeader
        title={data?.service.label ?? "Service"}
        description={<code>{service}</code>}
        breadcrumbs={
          <Breadcrumbs
            linkComponent={AppLink}
            items={[
              { id: "deployments", label: "Deployments", href: list },
              { id: "service", label: service },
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
        aria-label="Current deployment"
        title="Current deployment"
        description="Its stages run one after the other. Times are in UTC."
      >
        {error !== undefined ? (
          <LoadError
            title="Could not load this deployment"
            loaded={loaded}
            focusRef={root}
          />
        ) : data === undefined ? (
          <Skeleton label="Loading the deployment" className={styles.block} />
        ) : data === null ? (
          <EmptyState
            title="Service not found"
            description="The name is wrong, or the service was deleted."
            actions={
              <LinkButton linkComponent={AppLink} href={list}>
                View all services
              </LinkButton>
            }
          />
        ) : (
          <Current
            key={data.id}
            deployment={data}
            adapter={adapter}
            onFinish={reload}
          />
        )}
      </Panel>
      {data && error === undefined && (
        <>
          <Revisions deployment={data} target={target} />
          {target && (
            <Rollback
              key={data.service.revision + " " + target}
              deployment={data}
              target={target}
              adapter={adapter}
              onStarted={() => {
                navigate(hrefWith(search, { revision: "" }));
                setMessage(`The rollback to ${target} has started.`);
                reload();
                root.current?.focus();
              }}
            />
          )}
          <Impact service={service} adapter={adapter} />
        </>
      )}
      <Toast
        tone="success"
        message={message}
        onDismiss={() => setMessage("")}
      />
    </>
  );
}

function Current({
  deployment: { service, revisions, stageIds },
  adapter,
  onFinish,
}: {
  deployment: Deployment;
  adapter: DeploymentAdapter;
  /** Called once, when a deployment that was running has ended. */
  onFinish: () => void;
}) {
  const wasRunning = useRef(service.state === "deploying");
  const last = stageIds.at(-1);
  const subscribe = useCallback(
    (id: string, update: (stage: Job) => void) =>
      adapter.subscribeToStage(id, (stage) => {
        update(stage);
        const hasEnded =
          stage.state === "failed" ||
          (id === last && stage.state === "completed");
        if (!hasEnded || !wasRunning.current) return;
        wasRunning.current = false;
        onFinish();
      }),
    [adapter, last, onFinish],
  );
  const revision = revisions.find(({ id }) => id === service.revision);
  return (
    <div className={styles.stack}>
      {service.state === "failed" && (
        <Notice tone="danger" title="This deployment failed">
          Compare it with an earlier revision to roll it back.
        </Notice>
      )}
      <div className={styles.current}>
        <DescriptionList
          items={[
            { term: "Revision", description: <code>{service.revision}</code> },
            { term: "Change", description: revision?.summary ?? "Unknown" },
            {
              term: "Started",
              description: formatDateTime(Date.parse(service.deployedAt)),
            },
            { term: "Deployed by", description: service.deployedBy },
          ]}
        />
        <div role="group" aria-label="Stages">
          <OperationsCenter ids={stageIds} subscribe={subscribe} />
        </div>
      </div>
    </div>
  );
}

const columns: FieldColumn<Revision & { href?: string; action: string }>[] = [
  { field: "id", label: "Revision", width: 100, format: { type: "code" } },
  { field: "action", label: "Compare", width: 140, hrefField: "href" },
  { field: "summary", label: "Change", width: 240 },
  { field: "commit", label: "Commit", width: 110, format: { type: "code" } },
  { field: "author", label: "Author", width: 150 },
  {
    field: "createdAt",
    label: "Created",
    width: 190,
    format: { type: "dateTime" },
  },
];

function Revisions({
  deployment: { service, revisions },
  target,
}: {
  deployment: Deployment;
  target: string;
}) {
  const search = useSearch();
  return (
    <Panel
      title="Revisions"
      description="Compare a revision with the current one before you roll back to it."
    >
      <DataTable
        label="Revisions"
        mode="unpaged"
        columns={columns}
        rows={revisions.map((revision) =>
          revision.id === service.revision
            ? { ...revision, action: "Current" }
            : {
                ...revision,
                action: "Compare " + revision.id,
                href: hrefWith(search, { revision: revision.id }),
              },
        )}
        rowKey="id"
        activeKey={target}
        linkComponent={AppLink}
      />
    </Panel>
  );
}
