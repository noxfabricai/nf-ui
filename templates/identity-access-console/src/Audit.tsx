"use client";
import { useCallback, useRef, useState } from "react";
import { AuditLogExplorer, EmptyState, Skeleton } from "@noxfabric/ui";
import { readAuditFilters } from "@noxfabric/ui/models";
import type { IdentityAdapter } from "./adapter";
import { saveFile } from "./download";
import { formatNumber } from "./shell/format";
import { LoadError, useLoad } from "./shell/load";
import { useSearch } from "./shell/url";
import type { AuditFilters } from "./types";
import styles from "./Identity.module.css";

const pageSize = 10;

/** The explorer keeps its filters in the URL, with the prefix "audit.". */
export function AuditView({ adapter }: { adapter: IdentityAdapter }) {
  const search = useSearch();
  const root = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(1);
  // One string for the same filters, so that the same page does not load twice.
  const [filters, setFilters] = useState(() =>
    JSON.stringify(readAuditFilters(search)),
  );
  const loaded = useLoad(
    useCallback(
      (signal) =>
        adapter.listAuditEvents(
          { filters: JSON.parse(filters) as AuditFilters, page, pageSize },
          { signal },
        ),
      [adapter, filters, page],
    ),
  );
  const { data, error } = loaded;
  const hasFilter = Object.values(JSON.parse(filters)).some(Boolean);
  return (
    <div
      ref={root}
      tabIndex={-1}
      role="group"
      aria-label="Audit history"
      className={styles.stack}
    >
      {error !== undefined ? (
        <LoadError
          title="Could not load the audit history"
          loaded={loaded}
          focusRef={root}
        />
      ) : !data ? (
        <Skeleton label="Loading the audit history" className={styles.block} />
      ) : !data.total && !hasFilter ? (
        <EmptyState
          title="No audit events yet"
          description="Changes of roles, members and API keys appear here."
        />
      ) : (
        <AuditLogExplorer
          records={data.rows}
          paging={{
            page: data.page,
            pageCount: Math.max(1, Math.ceil(data.total / pageSize)),
            onQuery: (query) => {
              setFilters(JSON.stringify(query.filters));
              setPage(query.page);
            },
          }}
          // The explorer counts the rows it gets, which are one page.
          messages={{
            matching: `Matching events: ${formatNumber(data.total)}`,
          }}
          canExport
          onExport={async (exported) =>
            saveFile(
              "audit-events.ndjson",
              await adapter.exportAuditEvents(exported),
            )
          }
        />
      )}
    </div>
  );
}
