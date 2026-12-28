"use client";
import { useEffect, useRef, useState } from "react";
import {
  ChangePreview,
  DiffViewer,
  EmptyState,
  LinkButton,
  Notice,
  Panel,
} from "@noxfabric/ui";
import type { DeploymentAdapter } from "./adapter";
import { AppLink, hrefWith, useSearch } from "./shell/url";
import type { Deployment } from "./types";
import styles from "./Deployments.module.css";

/** What a rollback changes, and the plan to review before it starts. */
export function Rollback({
  deployment: { service, revisions },
  target,
  adapter,
  onStarted,
}: {
  deployment: Deployment;
  target: string;
  adapter: DeploymentAdapter;
  onStarted: () => void;
}) {
  const search = useSearch();
  const panel = useRef<HTMLElement>(null);
  const [failure, setFailure] = useState("");
  // The comparison opens below the link to it, so the focus follows.
  useEffect(() => panel.current?.focus(), []);
  const from = service.revision;
  const current = revisions.find(({ id }) => id === from);
  const chosen = revisions.find(({ id }) => id === target);
  const params = { service: service.id, from, to: target };

  /** Keeps the reason, because the plan only says that it failed. */
  async function explain<T>(run: () => Promise<T>) {
    setFailure("");
    try {
      return await run();
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setFailure(error instanceof Error ? error.message : "Try again.");
      throw error;
    }
  }

  return (
    <Panel
      ref={panel}
      tabIndex={-1}
      aria-label="Rollback"
      title={chosen ? "Roll back to " + target : "Rollback"}
      description={
        chosen &&
        `What changes from ${from}, the current revision, to ${target}: ${chosen.summary}.`
      }
      actions={
        <LinkButton
          linkComponent={AppLink}
          href={hrefWith(search, { revision: "" })}
        >
          Close comparison
        </LinkButton>
      }
    >
      {!chosen || !current ? (
        <EmptyState
          title="Revision not found"
          description={`${service.label} has no revision ${target} to go back to.`}
        />
      ) : target === from ? (
        <EmptyState
          title="This revision is current"
          description="Choose another one to compare it with."
        />
      ) : (
        <div className={styles.stack}>
          <DiffViewer before={current.config} after={chosen.config} />
          {service.state === "deploying" ? (
            <Notice tone="info" title="A deployment is running">
              You can roll back when it has ended.
            </Notice>
          ) : (
            <>
              {failure && (
                <Notice tone="danger" title="The rollback did not start">
                  {failure}
                </Notice>
              )}
              <ChangePreview
                revision={target}
                label={`${from} → ${target}`}
                actionLabel={"Roll back to " + target}
                preview={(_, signal) =>
                  explain(() => adapter.previewRollback(params, { signal }))
                }
                apply={async (planId) => {
                  await explain(() => adapter.rollBack({ ...params, planId }));
                  onStarted();
                }}
              />
            </>
          )}
        </div>
      )}
    </Panel>
  );
}
