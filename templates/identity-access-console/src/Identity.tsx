"use client";
import { NavTabs, PageHeader } from "@noxfabric/ui";
import { AccessView } from "./Access";
import type { IdentityAdapter } from "./adapter";
import { ApiKeysView } from "./ApiKeys";
import { AuditView } from "./Audit";
import { pageHref } from "./links";
import { RoleList } from "./RoleList";
import { RolePage } from "./RolePage";
import { AppLink, useSearch } from "./shell/url";

export const viewLabels = {
  roles: "Roles",
  access: "Effective access",
  keys: "API keys",
  audit: "Audit history",
};
export type View = keyof typeof viewLabels;
const views = Object.keys(viewLabels) as View[];

export function readPage(search: string) {
  const params = new URLSearchParams(search);
  const view = views.find((id) => id === params.get("view")) ?? "roles";
  return { view, role: view === "roles" ? (params.get("role") ?? "") : "" };
}

const viewHref = (search: string, view: View) =>
  pageHref(search, view === "roles" ? {} : { view });

/** The tabs of the console, and the page that the URL opens. */
export function Identity({ adapter }: { adapter: IdentityAdapter }) {
  const search = useSearch();
  const { view, role } = readPage(search);
  if (role)
    return (
      <RolePage
        key={role}
        id={role}
        list={viewHref(search, "roles")}
        adapter={adapter}
      />
    );
  return (
    <>
      <PageHeader
        title="Identity and access"
        description="Who can do what in this organization, and who changed it."
      />
      <NavTabs
        label="Identity and access"
        current={view}
        linkComponent={AppLink}
        items={views.map((id) => ({
          id,
          label: viewLabels[id],
          href: viewHref(search, id),
        }))}
      />
      {view === "roles" && <RoleList adapter={adapter} />}
      {view === "access" && <AccessView adapter={adapter} />}
      {view === "keys" && <ApiKeysView adapter={adapter} />}
      {view === "audit" && <AuditView adapter={adapter} />}
    </>
  );
}
