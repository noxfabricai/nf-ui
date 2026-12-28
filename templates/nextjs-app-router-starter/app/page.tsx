import { Suspense } from "react";
import { PageHeader, Panel } from "@noxfabric/ui";
import { CreateResource } from "../components/CreateResource";
import { ResourceFilters } from "../components/ResourceFilters";
import {
  ResourceTable,
  ResourceTableSkeleton,
} from "../components/ResourceTable";
import { SampleData } from "../components/SampleData";
import { readQuery } from "../lib/query";

const resultsId = "resource-results";

export default async function ResourcesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = readQuery(await searchParams);
  return (
    <>
      <PageHeader
        title="Resources"
        description="Compute, databases, caches, queues and storage in this workspace."
        actions={<CreateResource source={query.source} />}
      />
      <Panel
        id={resultsId}
        tabIndex={-1}
        aria-label="All resources"
        title="All resources"
        description="Most recently updated first. Times are in UTC."
      >
        <ResourceFilters query={query} />
        <Suspense fallback={<ResourceTableSkeleton />}>
          <ResourceTable query={query} resultsId={resultsId} />
        </Suspense>
      </Panel>
      <SampleData source={query.source} />
    </>
  );
}
