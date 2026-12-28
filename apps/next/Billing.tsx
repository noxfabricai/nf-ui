import {
  LinkButton,
  PageHeader,
  Panel,
  Theme,
  UsageMeter,
  type ThemeProps,
} from "@noxfabric/ui";
import { Alerts, Costs } from "./Costs";
import { costsFor, quotas } from "./billing-data";

/** Shared by both routers. Only Costs and Alerts need a client module. */
export function Billing(theme: Pick<ThemeProps, "theme" | "density">) {
  return (
    <Theme {...theme} style={{ padding: 16, minHeight: "90vh" }}>
      <main className="nf-stack" style={{ maxWidth: 1000, margin: "auto" }}>
        <PageHeader title="Costs and usage" />
        <Alerts />
        <Panel title="Usage">
          {quotas.map(({ id, ...quota }) => (
            <UsageMeter
              key={id}
              {...quota}
              actions={
                id === "seats" ? (
                  <LinkButton size="small" href="/forms">
                    Request more seats
                  </LinkButton>
                ) : undefined
              }
            />
          ))}
        </Panel>
        <Costs initial={costsFor("december")} />
      </main>
    </Theme>
  );
}
