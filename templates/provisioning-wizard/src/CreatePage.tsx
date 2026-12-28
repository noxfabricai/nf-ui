"use client";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  Breadcrumbs,
  Notice,
  PageHeader,
  ResourceWizard,
  Skeleton,
} from "@noxfabric/ui";
import type { StorageAdapter } from "@noxfabric/ui/models";
import type { ProvisioningAdapter } from "./adapter";
import { Estimate } from "./Estimate";
import { LoadError, useLoad } from "./shell/load";
import { AppLink, hrefWith, navigate, useSearch } from "./shell/url";
import { createSteps } from "./steps";
import type { CostEstimate, ResourceValues } from "./types";
import styles from "./Provisioning.module.css";

/** Reads the storage of the browser only when a draft is used. */
const browserDrafts: StorageAdapter = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
};

const newRequestId = () =>
  [...crypto.getRandomValues(new Uint32Array(4))]
    .map((part) => part.toString(16))
    .join("-");

export function CreatePage({
  adapter,
  drafts = browserDrafts,
}: {
  adapter: ProvisioningAdapter;
  drafts?: StorageAdapter;
}) {
  const search = useSearch();
  const root = useRef<HTMLDivElement>(null);
  const [failure, setFailure] = useState("");
  const loaded = useLoad(
    useCallback((signal) => adapter.getOptions({ signal }), [adapter]),
  );
  const { data, error } = loaded;
  const steps = useMemo(() => data && createSteps(data), [data]);
  // Raise the version when the meaning of a field changes.
  const draft = useMemo(
    () => ({ storage: drafts, key: "acme.resource-draft", version: 1 }),
    [drafts],
  );
  /** The estimate on the screen, and the values it is for. */
  const shown = useRef<{ key: string; estimate: CostEstimate }>(undefined);
  const attempt = useRef({ key: "", requestId: "" });

  async function create(values: ResourceValues) {
    setFailure("");
    const key = JSON.stringify(values);
    try {
      if (shown.current?.key !== key)
        throw new Error("Wait for the cost estimate, then create the resource.");
      // A retry of the same values must not create a second resource.
      if (attempt.current.key !== key)
        attempt.current = { key, requestId: newRequestId() };
      const { id } = await adapter.createResource({
        values,
        estimateId: shown.current.estimate.id,
        requestId: attempt.current.requestId,
      });
      navigate(hrefWith(search, { view: "", resource: id }));
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : "Try again.");
      throw cause;
    }
  }

  return (
    <>
      <PageHeader
        title="Create a resource"
        description="The steps follow your answers. Nothing is created before you review it."
        breadcrumbs={
          <Breadcrumbs
            linkComponent={AppLink}
            items={[
              {
                id: "resources",
                label: "Resources",
                href: hrefWith(search, { view: "" }),
              },
              { id: "new", label: "Create a resource" },
            ]}
          />
        }
      />
      <div
        ref={root}
        tabIndex={-1}
        role="group"
        aria-label="New resource"
        className={styles.stack}
      >
        {failure && (
          <Notice
            tone="danger"
            role="alert"
            title="The resource was not created"
          >
            {failure}
          </Notice>
        )}
        {error !== undefined ? (
          <LoadError
            title="Could not load the options"
            loaded={loaded}
            focusRef={root}
          />
        ) : !steps ? (
          <Skeleton label="Loading the options" className={styles.block} />
        ) : (
          <ResourceWizard
            steps={steps}
            draft={draft}
            estimate={(values) => {
              const key = JSON.stringify(values);
              return (
                <Estimate
                  key={key}
                  values={key}
                  adapter={adapter}
                  onLoad={(estimate) => {
                    shown.current = { key, estimate };
                  }}
                />
              );
            }}
            onCreate={create}
          />
        )}
      </div>
    </>
  );
}
