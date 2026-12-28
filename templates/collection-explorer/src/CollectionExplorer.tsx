"use client";
import { useCallback, useRef, useState } from "react";
import {
  BulkActionBar,
  Button,
  DataTable,
  EmptyState,
  LinkButton,
  Notice,
  PageHeader,
  Skeleton,
  SplitPanel,
  Toast,
} from "@noxfabric/ui";
import type { CollectionView, StorageAdapter } from "@noxfabric/ui/models";
import type { CollectionAdapter } from "./adapter";
import { RecordDetail } from "./RecordDetail";
import { LoadError, useLoad } from "./shell/load";
import { AppLink, navigate, useSearch } from "./shell/url";
import { Toolbar } from "./Toolbar";
import type { Collection } from "./types";
import { filterProblem, readView, viewHref } from "./view";
import styles from "./CollectionExplorer.module.css";

export type CollectionExplorerProps<T> = {
  /** Keep it outside the component, so that it stays the same object. */
  collection: Collection<T>;
  adapter: CollectionAdapter<T>;
  storage: StorageAdapter;
  pageSize?: number;
};

/** A browser for any collection. The URL holds the view and the open record. */
export function CollectionExplorer<T>({
  collection,
  adapter,
  storage,
  pageSize = 10,
}: CollectionExplorerProps<T>) {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const view = readView(search, collection);
  const record = params.get("record") ?? "";
  const { query, sort, ascending, page, columns } = view;
  const problem = filterProblem(query, collection);

  const results = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState("");
  // Belongs to one filter, so an action never reaches records out of sight.
  const [selection, setSelection] = useState({ query, ids: [] as string[] });
  const selected = selection.query === query ? selection.ids : [];
  // Goes up after an action, so the records are read again.
  const [revision, setRevision] = useState(0);

  const href = (changes: Partial<CollectionView>, openRecord = "") =>
    viewHref({ ...view, ...changes }, collection, {
      source: params.get("source"),
      record: openRecord,
    });
  const cleared = href({ query: "", page: 1 });

  const loaded = useLoad(
    useCallback(
      async (signal) =>
        problem === undefined
          ? adapter.list({ query, sort, ascending, page, pageSize }, { signal })
          : undefined,
      [adapter, problem, query, sort, ascending, page, pageSize, revision],
    ),
  );
  const { data, error, isLoading } = loaded;

  const table = (
    <DataTable
      label={collection.label}
      mode="server"
      rows={data?.rows ?? []}
      rowKey={collection.getId}
      columns={collection.columns.filter((column) =>
        columns.includes(column.field),
      )}
      // Rows stay in view while the next ones load.
      loading={!data}
      aria-busy={isLoading}
      loadingContent={
        <Skeleton label="Loading records" className={styles.line} />
      }
      total={data?.total ?? 0}
      page={data?.page ?? page}
      pageSize={pageSize}
      pageHref={(next) => href({ page: next })}
      linkComponent={AppLink}
      sort={sort}
      ascending={ascending}
      onSort={(field, up) =>
        navigate(href({ sort: field, ascending: up, page: 1 }))
      }
      selection={selected}
      onSelection={(ids) => setSelection({ query, ids })}
      activeKey={record}
      onPreview={(row) => {
        const id = collection.getId(row);
        navigate(href({}, id === record ? "" : id));
      }}
      empty={
        query ? (
          <EmptyState
            title="Nothing matches this filter"
            description="Try another word or field, or clear the filter."
            actions={
              <LinkButton linkComponent={AppLink} href={cleared}>
                Clear filter
              </LinkButton>
            }
          />
        ) : (
          <EmptyState
            title="Nothing here yet"
            description="Records appear here as soon as there are any."
          />
        )
      }
    />
  );

  return (
    <>
      <PageHeader
        title={collection.label}
        description={collection.description}
        actions={
          <Button isLoading={isLoading && !!data} onClick={loaded.reload}>
            Refresh
          </Button>
        }
      />
      <Toolbar
        collection={collection}
        view={view}
        problem={problem}
        clearHref={cleared}
        storage={storage}
        onChange={(next, name) => {
          navigate(href(next));
          if (name) setMessage(`Applied the view ${name}.`);
        }}
      />
      <SplitPanel
        storageKey="collection-explorer:detail"
        onClose={() => navigate(href({}))}
        detail={
          record && (
            <RecordDetail
              key={record}
              id={record}
              collection={collection}
              adapter={adapter}
              revision={revision}
              onClose={() => navigate(href({}))}
            />
          )
        }
      >
        <div
          ref={results}
          tabIndex={-1}
          role="group"
          aria-label="Results"
          className={styles.stack}
        >
          {selected.length > 0 && (
            <Actions
              query={query}
              selected={selected}
              collection={collection}
              adapter={adapter}
              onComplete={() => setRevision((value) => value + 1)}
              onClear={() => {
                setSelection({ query, ids: [] });
                results.current?.focus({ preventScroll: true });
              }}
            />
          )}
          {problem !== undefined ? (
            <Notice
              tone="warning"
              title="This filter cannot be read"
              actions={
                <LinkButton linkComponent={AppLink} href={cleared}>
                  Clear filter
                </LinkButton>
              }
            >
              Correct the text above to see results.
            </Notice>
          ) : error !== undefined ? (
            <LoadError
              title={"Could not load " + collection.label.toLowerCase()}
              loaded={loaded}
              focusRef={results}
            />
          ) : (
            table
          )}
        </div>
      </SplitPanel>
      <Toast
        tone="success"
        message={message}
        onDismiss={() => setMessage("")}
      />
    </>
  );
}

/** Runs an action on the selected records, or on every match. */
function Actions<T>({
  query,
  selected,
  collection,
  adapter,
  onComplete,
  onClear,
}: Pick<CollectionExplorerProps<T>, "collection" | "adapter"> & {
  query: string;
  selected: string[];
  onComplete: () => void;
  onClear: () => void;
}) {
  const { data } = useLoad(
    useCallback(
      (signal) => adapter.listIds({ query }, { signal }),
      [adapter, query],
    ),
  );
  return (
    <BulkActionBar
      selected={selected}
      // Only the selection until the IDs of every match are known.
      matching={data ?? selected}
      actions={collection.actions.map(({ id: action, label }) => ({
        label,
        run: (id) => adapter.runAction(action, id),
      }))}
      onComplete={onComplete}
      onClear={onClear}
    />
  );
}
