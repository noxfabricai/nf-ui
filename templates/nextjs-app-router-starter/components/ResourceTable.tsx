import {
  DataTable,
  EmptyState,
  Notice,
  Skeleton,
  type FieldColumn,
} from "@noxfabric/ui";
import {
  getAdapter,
  ResourceServiceError,
  type ListResourcesResult,
} from "../lib/adapter";
import { kindLabels, statuses } from "../lib/display";
import { resourcesHref, type ResourceQuery } from "../lib/query";
import type { Resource } from "../lib/types";
import { AppLink } from "./AppLink";
import { RetryButton } from "./RetryButton";

const pageSize = 10;

type Row = Omit<Resource, "kind"> & { kind: string; href: string };

/** Plain data, so this server component can pass it to DataTable. */
const columns: FieldColumn<Row>[] = [
  { field: "name", label: "Name", width: 200, hrefField: "href" },
  { field: "kind", label: "Kind", width: 110 },
  { field: "region", label: "Region", width: 140 },
  {
    field: "status",
    label: "Status",
    width: 140,
    format: { type: "status", values: statuses },
  },
  { field: "owner", label: "Owner", width: 130 },
  {
    field: "monthlyCost",
    label: "Monthly cost",
    width: 130,
    format: { type: "currency", currency: "USD" },
  },
  {
    field: "updatedAt",
    label: "Updated",
    width: 200,
    format: { type: "dateTime" },
  },
];

/** Reads one page of resources on the server. */
export async function ResourceTable({
  query,
  resultsId,
}: {
  query: ResourceQuery;
  resultsId: string;
}) {
  let result: ListResourcesResult;
  try {
    result = await getAdapter(query.source).listResources({
      search: query.search,
      region: query.region,
      page: query.page,
      pageSize,
    });
  } catch (error) {
    if (!(error instanceof ResourceServiceError)) throw error;
    return (
      <Notice
        tone="danger"
        role="alert"
        title="Could not load resources"
        actions={<RetryButton resultsId={resultsId} />}
      >
        {error.message}
      </Notice>
    );
  }
  const isFiltered = !!(query.search || query.region);
  return (
    <DataTable
      label="Resources"
      mode="server"
      rows={result.rows.map(
        (row): Row => ({
          ...row,
          kind: kindLabels[row.kind],
          href: `/resources/${encodeURIComponent(row.id)}`,
        }),
      )}
      rowKey="id"
      columns={columns}
      total={result.total}
      page={result.page}
      pageSize={pageSize}
      pageHref={{ href: resourcesHref({ ...query, page: 1 }) }}
      linkComponent={AppLink}
      empty={
        isFiltered ? (
          <EmptyState
            title="No resources match these filters"
            description="Try another name, ID, owner or region, or clear the filters."
          />
        ) : (
          <EmptyState
            title="No resources yet"
            description="Resources appear here once you create them."
          />
        )
      }
    />
  );
}

/** Holds the place of the table while the first page of rows loads. */
export function ResourceTableSkeleton() {
  return (
    <DataTable
      label="Resources"
      mode="server"
      rows={[]}
      rowKey="id"
      columns={columns}
      loading
      loadingContent={
        <Skeleton label="Loading resources" className="table-skeleton" />
      }
    />
  );
}
