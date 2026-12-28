import { NavTabs } from "@noxfabric/ui";
import { resourcesHref, sources, type Source } from "../lib/query";
import { AppLink } from "./AppLink";

const labels: Record<Source, string> = {
  synthetic: "Synthetic data",
  empty: "Empty fixture",
  error: "Error fixture",
};

/** For the demo only. Delete it with `source` once the adapter is yours. */
export function SampleData({ source }: { source: Source }) {
  return (
    <footer className="sample-data">
      <span>Sample data for this demo</span>
      <NavTabs
        label="Sample data"
        current={source}
        linkComponent={AppLink}
        items={sources.map((id) => ({
          id,
          label: labels[id],
          href: resourcesHref({ source: id }),
        }))}
      />
    </footer>
  );
}
