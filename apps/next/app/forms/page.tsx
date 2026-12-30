import {
  DescriptionList,
  NavTabs,
  PageHeader,
  Pagination,
  Panel,
  StatusIndicator,
  Theme,
} from "@noxfabric/ui";
import { EndpointForm } from "./EndpointForm";

const pageCount = 6;
/** Universal primitives stay on the server. The form is the only client island. */
export default async function Forms({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const requested = Number((await searchParams).page);
  const page = Math.min(pageCount, Math.max(1, Math.floor(requested) || 1));
  return (
    <Theme theme="system" style={{ padding: 16, minHeight: "90vh" }}>
      <div className="nf-stack" style={{ maxWidth: 720, margin: "auto" }}>
        <PageHeader
          title="Webhooks"
          description="Endpoints that receive delivery events"
          meta={<StatusIndicator status="success">Active</StatusIndicator>}
        />
        <NavTabs
          label="Webhooks"
          current="endpoints"
          items={[
            { id: "endpoints", label: "Endpoints", href: "/forms" },
            { id: "classic", label: "Pages Router", href: "/forms-classic" },
          ]}
        />
        <EndpointForm />
        <Panel title="Recent deliveries">
          <DescriptionList
            items={[
              { term: "First event", description: `evt_${page * 25 - 24}` },
              { term: "Last event", description: `evt_${page * 25}` },
            ]}
          />
          <Pagination
            label="Delivery pages"
            page={page}
            pageCount={pageCount}
            pageHref={(n) => "/forms?page=" + n}
          />
        </Panel>
      </div>
    </Theme>
  );
}
