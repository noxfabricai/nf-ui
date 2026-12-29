"use client";
import { useState } from "react";
import {
  Button,
  Checkbox,
  ServiceAnnouncements,
  type AnnouncementDismissal,
} from "@noxfabric/ui";
import { announcements, escalated } from "./announcement-data";
import { Demo } from "./Demo";

/** The host owns the feeds and saves what the user dismissed. */
export function AnnouncementsDemo() {
  const [dismissals, setDismissals] = useState<AnnouncementDismissal[]>([]),
    [critical, setCritical] = useState(false),
    [stale, setStale] = useState(false),
    [fail, setFail] = useState(false);
  return (
    <Demo
      controls={
        <>
          <Checkbox
            label="Escalate the incident"
            checked={critical}
            onChange={(e) => setCritical(e.target.checked)}
          />
          <Checkbox
            label="Simulate dismissal failure"
            checked={fail}
            onChange={(e) => setFail(e.target.checked)}
          />
          <Checkbox
            label="Simulate refresh failure"
            checked={stale}
            onChange={(e) => setStale(e.target.checked)}
          />
          <Button size="small" onClick={() => setDismissals([])}>
            Restore dismissed
          </Button>
        </>
      }
    >
      <ServiceAnnouncements
        announcements={critical ? escalated : announcements}
        dismissals={dismissals}
        onDismiss={async (dismissal) => {
          if (fail) throw Error("Dismissal failed");
          setDismissals((saved) => [...saved, dismissal]);
        }}
        onExpire={(expired) =>
          setDismissals((saved) =>
            saved.filter(
              (d) =>
                !expired.some(
                  (e) => e.id === d.id && e.severity === d.severity,
                ),
            ),
          )
        }
        error={
          stale &&
          "Service status could not be refreshed. The last known announcements are shown."
        }
        onRetry={() => setStale(false)}
      />
    </Demo>
  );
}
