import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  Breadcrumbs,
  DescriptionList,
  PageHeader,
  Panel,
  StatusIndicator,
} from "@noxfabric/ui";
import { AppLink } from "../../../components/AppLink";
import { getAdapter } from "../../../lib/adapter";
import {
  formatCost,
  formatDateTime,
  kindLabels,
  statuses,
} from "../../../lib/display";

type Props = { params: Promise<{ id: string }> };

/** One read for the title and the page. */
const getResource = cache((id: string) => getAdapter().getResource(id));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resource = await getResource((await params).id);
  return { title: resource?.name ?? "Not found" };
}

const Time = ({ value }: { value: string }) => (
  <time dateTime={value} title={value}>
    {formatDateTime(value)}
  </time>
);

export default async function ResourcePage({ params }: Props) {
  const resource = await getResource((await params).id);
  if (!resource) notFound();
  const { label, status } = statuses[resource.status];
  return (
    <>
      <PageHeader
        breadcrumbs={
          <Breadcrumbs
            linkComponent={AppLink}
            items={[
              { id: "resources", label: "Resources", href: "/" },
              { id: resource.id, label: resource.name },
            ]}
          />
        }
        title={resource.name}
        meta={<StatusIndicator status={status}>{label}</StatusIndicator>}
      />
      <Panel title="Details">
        <DescriptionList
          items={[
            { term: "ID", description: <code>{resource.id}</code> },
            { term: "Kind", description: kindLabels[resource.kind] },
            { term: "Region", description: resource.region },
            { term: "Owner", description: resource.owner },
            { term: "Replicas", description: resource.replicas },
            {
              term: "Monthly cost",
              description: formatCost(resource.monthlyCost),
            },
            {
              term: "Created",
              description: <Time value={resource.createdAt} />,
            },
            {
              term: "Updated",
              description: <Time value={resource.updatedAt} />,
            },
          ]}
        />
      </Panel>
    </>
  );
}
