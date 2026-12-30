import {
  Breadcrumbs,
  DataTable,
  LinkButton,
  Notice,
  PageHeader,
  Theme,
} from "@noxfabric/ui";
import type { ThemeProps } from "@noxfabric/ui";
import { AppLink } from "./AppLink";
import { ConsoleNav } from "./ConsoleNav";
import { MailInbox } from "./MailInbox";
import { pageTitles, type TableConfig, type View } from "./console-data";
import styles from "./console.module.css";

export type ConsoleProps = {
  base: string;
  view: View | "mail";
  /** Left out on the mail page. */
  table?: TableConfig;
  record?: string | null;
  canExport: boolean;
};
/** Shared by both routers. It has no callbacks, so it renders on the server. */
export function Console({
  base,
  view,
  table,
  record,
  canExport,
  ...theme
}: ConsoleProps & Pick<ThemeProps, "theme" | "density">) {
  return (
    <Theme {...theme} style={{ padding: 16, minHeight: "90vh" }}>
      <div className={styles.layout}>
        <ConsoleNav base={base} active={view} />
        <main className="nf-stack">
          <PageHeader
            title={pageTitles[view]}
            breadcrumbs={
              <Breadcrumbs
                linkComponent={AppLink}
                items={[
                  {
                    id: "console",
                    label: "Acme console",
                    href: base + "/invoices",
                  },
                  ...(view === "invoices" || view === "mail"
                    ? []
                    : [{ id: "delivery", label: "Delivery" }]),
                  {
                    id: view,
                    label: pageTitles[view],
                    href: base + "/" + view,
                  },
                ]}
              />
            }
          />
          {record && <Notice title={record}>Record details</Notice>}
          {table ? (
            <DataTable
              {...table}
              linkComponent={AppLink}
              toolbar={
                view === "audit" && canExport ? (
                  <LinkButton size="small" href="/audit-export" download>
                    Export audit records
                  </LinkButton>
                ) : undefined
              }
            />
          ) : (
            <MailInbox urlKey="mail" />
          )}
        </main>
      </div>
    </Theme>
  );
}
