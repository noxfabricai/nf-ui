"use client";
import { useCallback, useRef } from "react";
import { ApiKeyManager, EmptyState, Skeleton } from "@noxfabric/ui";
import type { IdentityAdapter } from "./adapter";
import { LoadError, useLoad } from "./shell/load";
import styles from "./Identity.module.css";

export function ApiKeysView({ adapter }: { adapter: IdentityAdapter }) {
  const root = useRef<HTMLDivElement>(null);
  const loaded = useLoad(
    useCallback((signal) => adapter.listApiKeys({ signal }), [adapter]),
  );
  const { data, error, reload } = loaded;
  /** Shows the change in the list. The new value stays open meanwhile. */
  const refresh = async <T,>(change: Promise<T>) => {
    const result = await change;
    reload();
    return result;
  };
  return (
    <div
      ref={root}
      tabIndex={-1}
      role="group"
      aria-label="Keys of this organization"
      className={styles.stack}
    >
      {error !== undefined && (
        <LoadError
          title="Could not load API keys"
          loaded={loaded}
          focusRef={root}
        />
      )}
      {/* It stays when a refresh fails, because it can show a value once. */}
      {data ? (
        <>
          {!data.keys.length && (
            <EmptyState
              title="No API keys yet"
              description="Create the first one below. Its value is shown once."
            />
          )}
          <ApiKeyManager
            keys={data.keys}
            scopes={data.options.scopes}
            environments={data.options.environments}
            creationPolicy={{ maximumExpiryDays: 365 }}
            onCreate={(draft) => refresh(adapter.createApiKey(draft))}
            onRotate={(id) => refresh(adapter.rotateApiKey(id))}
            onRevoke={(id) => refresh(adapter.revokeApiKey(id))}
          />
        </>
      ) : (
        error === undefined && (
          <Skeleton label="Loading API keys" className={styles.block} />
        )
      )}
    </div>
  );
}
