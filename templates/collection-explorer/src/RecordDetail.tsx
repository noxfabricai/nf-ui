"use client";
import { useCallback, useRef } from "react";
import { EmptyState, Skeleton } from "@noxfabric/ui";
import type { CollectionAdapter } from "./adapter";
import { LoadError, useLoad } from "./shell/load";
import type { Collection } from "./types";
import styles from "./CollectionExplorer.module.css";

/** Reads one record, so a link works for records on any page. */
export function RecordDetail<T>({
  id,
  collection,
  adapter,
  revision,
  onClose,
}: {
  id: string;
  collection: Collection<T>;
  adapter: CollectionAdapter<T>;
  revision: number;
  onClose: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const loaded = useLoad(
    useCallback(
      (signal) => adapter.get(id, { signal }),
      [adapter, id, revision],
    ),
  );
  const { data, error } = loaded;
  return (
    <div
      ref={root}
      tabIndex={-1}
      role="group"
      aria-label={"Details of " + id}
      className={styles.stack}
      onKeyDown={(event) => {
        // In a search field, Escape clears the text first.
        if (event.key !== "Escape" || event.target instanceof HTMLInputElement)
          return;
        onClose();
      }}
    >
      {error !== undefined ? (
        <LoadError
          title="Could not load this record"
          loaded={loaded}
          focusRef={root}
        />
      ) : data === undefined ? (
        <Skeleton label="Loading the record" className={styles.line} />
      ) : data === null ? (
        <EmptyState
          title="Record not found"
          description={`There is no record with the ID ${id}. It may have been deleted.`}
        />
      ) : (
        collection.renderDetail(data)
      )}
    </div>
  );
}
