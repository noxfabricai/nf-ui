"use client";
import { Field, NavTabs, PageHeader, Select } from "@noxfabric/ui";
import type { BillingAdapter } from "./adapter";
import { BudgetsView } from "./Budgets";
import { CostsView } from "./Costs";
import { InvoicesView } from "./Invoices";
import { AppLink, navigate, useSearch } from "./shell/url";
import type { Account } from "./types";
import { UsageView } from "./Usage";

export const viewLabels = {
  costs: "Costs",
  usage: "Usage and quotas",
  budgets: "Budgets",
  invoices: "Invoices",
};
export type View = keyof typeof viewLabels;
const views = Object.keys(viewLabels) as View[];

export const readView = (search: string): View => {
  const value = new URLSearchParams(search).get("view");
  return views.find((view) => view === value) ?? "costs";
};

export type BillingProps = {
  adapter: BillingAdapter;
  /** At least one. The list comes from your session, not from the URL. */
  accounts: Account[];
};

/** The account, the tabs and the page that the URL opens. */
export function Billing({ adapter, accounts }: BillingProps) {
  const search = useSearch();
  const view = readView(search);
  const id = new URLSearchParams(search).get("account");
  const account = accounts.find((item) => item.id === id) ?? accounts[0];
  /** Starts the page without the filters of the current one. */
  const href = (nextView: View, nextAccount: string) => {
    const params = new URLSearchParams();
    if (nextView !== "costs") params.set("view", nextView);
    if (nextAccount !== accounts[0].id) params.set("account", nextAccount);
    const source = new URLSearchParams(search).get("source");
    if (source) params.set("source", source);
    return "?" + params;
  };
  const page = { adapter, account };
  return (
    <>
      <PageHeader
        title="Billing"
        description={`${account.label} is billed in ${account.currency}. Months are in UTC.`}
        actions={
          <Field label="Account">
            <Select
              value={account.id}
              onChange={(event) => navigate(href(view, event.target.value))}
            >
              {accounts.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label} ({item.currency})
                </option>
              ))}
            </Select>
          </Field>
        }
      />
      <NavTabs
        label="Billing"
        current={view}
        linkComponent={AppLink}
        items={views.map((item) => ({
          id: item,
          label: viewLabels[item],
          href: href(item, account.id),
        }))}
      />
      {/* The key drops the data of the old account, and with it its currency. */}
      {view === "costs" && <CostsView key={account.id} {...page} />}
      {view === "usage" && <UsageView key={account.id} {...page} />}
      {view === "budgets" && <BudgetsView key={account.id} {...page} />}
      {view === "invoices" && <InvoicesView key={account.id} {...page} />}
    </>
  );
}
