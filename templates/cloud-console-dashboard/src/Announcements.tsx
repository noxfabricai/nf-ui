"use client";
import { useCallback, useState } from "react";
import { ServiceAnnouncements } from "@noxfabric/ui";
import type { DashboardAdapter } from "./adapter";
import { useLoad } from "./shell/load";
import type { AnnouncementDismissal, Scope } from "./types";

/** Incidents and maintenance that affect the scope. */
export function Announcements({
  adapter,
  scope,
}: {
  adapter: DashboardAdapter;
  scope: Scope;
}) {
  const loaded = useLoad(
    useCallback(
      (signal) => adapter.listAnnouncements({ scope }, { signal }),
      [adapter, scope],
    ),
  );
  const [dismissed, setDismissed] = useState<AnnouncementDismissal[]>([]);
  return (
    <ServiceAnnouncements
      announcements={loaded.data?.announcements ?? []}
      dismissals={[...(loaded.data?.dismissals ?? []), ...dismissed]}
      onDismiss={async (dismissal) => {
        await adapter.dismissAnnouncement(dismissal);
        setDismissed((old) => [...old, dismissal]);
      }}
      error={loaded.error}
      onRetry={loaded.reload}
    />
  );
}
