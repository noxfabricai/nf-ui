"use client";
import { useState } from "react";
import { Button, Checkbox, NotificationCenter } from "@noxfabric/ui";
import { arrival, notifications } from "./notification-data";
import { Demo } from "./Demo";

/** The host owns the feeds and saves what the user has read. */
export function NotificationsDemo() {
  const [items, setItems] = useState(notifications),
    [stale, setStale] = useState(false),
    [fail, setFail] = useState(false);
  return (
    <Demo
      controls={
        <>
          <Checkbox
            label="Simulate save failure"
            checked={fail}
            onChange={(e) => setFail(e.target.checked)}
          />
          <Checkbox
            label="Simulate refresh failure"
            checked={stale}
            onChange={(e) => setStale(e.target.checked)}
          />
          <Button
            size="small"
            onClick={() => setItems((saved) => [...saved, arrival])}
          >
            Receive an event
          </Button>
          <Button size="small" onClick={() => setItems(notifications)}>
            Start over
          </Button>
        </>
      }
    >
      <NotificationCenter
        notifications={items}
        onReadChange={async (changed, read) => {
          await new Promise((resolve) => setTimeout(resolve, 200));
          if (fail) throw Error("The read state was not saved");
          const ids = new Set(changed.map(({ id }) => id));
          setItems((saved) =>
            saved.map((item) => (ids.has(item.id) ? { ...item, read } : item)),
          );
        }}
        error={
          stale &&
          "Notifications could not be refreshed. The last known ones are shown."
        }
        onRetry={() => setStale(false)}
      />
    </Demo>
  );
}
