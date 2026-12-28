"use client";
import { useState } from "react";
import {
  Button,
  Navigation,
  ScopeSwitcher,
  type NavItem,
  type Scope,
} from "@noxfabric/ui";
import { ActivityView } from "./Activity";
import type { DashboardAdapter } from "./adapter";
import { Announcements } from "./Announcements";
import { Overview } from "./Overview";
import { QuotasView } from "./Quotas";
import { AppLink, hrefWith, navigate, useSearch } from "./shell/url";
import styles from "./Dashboard.module.css";

export const viewLabels = {
  overview: "Overview",
  activity: "Activity",
  quotas: "Usage and quotas",
};
export type View = keyof typeof viewLabels;
const views = Object.keys(viewLabels) as View[];

export const readView = (search: string): View => {
  const value = new URLSearchParams(search).get("view");
  return views.find((view) => view === value) ?? "overview";
};

const scopeKeys = ["organization", "project", "environment", "region"] as const;
/** The scope in the URL, or the first one when this session cannot open it. */
function readScope(search: string, scopes: Scope[]) {
  const params = new URLSearchParams(search);
  return (
    scopes.find(
      (scope) =>
        !scope.unavailable &&
        scopeKeys.every((key) => scope[key] === params.get(key)),
    ) ??
    scopes.find((scope) => !scope.unavailable) ??
    scopes[0]
  );
}

export type DashboardProps = {
  adapter: DashboardAdapter;
  /** At least one. The list comes from your session, not from the URL. */
  scopes: Scope[];
};

/** The scoped navigation and the page beside it. */
export function Dashboard({ adapter, scopes }: DashboardProps) {
  const search = useSearch();
  const [menuOpen, setMenuOpen] = useState(false);
  const view = readView(search);
  const scope = readScope(search, scopes);
  // Links keep the scope and start the new page without its old filters.
  const items: NavItem[] = views.map((id) => ({
    id,
    label: viewLabels[id],
    href: hrefWith(search, {
      view: id === "overview" ? "" : id,
      kind: "",
      page: "",
    }),
  }));
  const navigation = {
    items,
    active: view,
    workspace: scope.project,
    linkComponent: AppLink,
    breadcrumbs: false,
    preferences: { showShortcuts: false },
  };
  const page = { adapter, scope };
  return (
    <div className={styles.layout}>
      <div className={styles.sidebar}>
        <Navigation {...navigation} />
      </div>
      <div className={styles.menu}>
        <Button
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          Menu
        </Button>
        {menuOpen && (
          <Navigation
            {...navigation}
            mobile
            onDismiss={() => setMenuOpen(false)}
          />
        )}
      </div>
      <div className={styles.content}>
        <ScopeSwitcher
          options={scopes}
          value={scope}
          messages={{
            organization: "Organization",
            project: "Project",
            environment: "Environment",
            region: "Region",
          }}
          onChange={(next) =>
            navigate(
              hrefWith(search, {
                ...Object.fromEntries(scopeKeys.map((key) => [key, next[key]])),
                page: "",
              }),
            )
          }
        >
          <div className={styles.content}>
            <Announcements {...page} />
            {view === "overview" && <Overview {...page} />}
            {view === "activity" && <ActivityView {...page} />}
            {view === "quotas" && <QuotasView {...page} />}
          </div>
        </ScopeSwitcher>
      </div>
    </div>
  );
}
