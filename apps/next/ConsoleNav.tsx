"use client";
import { useState } from "react";
import { Button, Navigation } from "@noxfabric/ui";
import { AppLink } from "./AppLink";
import styles from "./console.module.css";

export function ConsoleNav({ base, active }: { base: string; active: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <div className={styles.menu}>
        <Button aria-expanded={open} onClick={() => setOpen(!open)}>
          Menu
        </Button>
      </div>
      <div className={styles.nav} data-open={open}>
        <Navigation
          workspace="billing-console"
          current={active}
          linkComponent={AppLink}
          breadcrumbs={false}
          mobile={open}
          onDismiss={() => setOpen(false)}
          items={[
            { id: "invoices", label: "Invoices", href: base + "/invoices" },
            { id: "mail", label: "Mail Inbox", href: base + "/mail" },
            {
              id: "delivery",
              label: "Delivery",
              children: [
                {
                  id: "logs",
                  label: "Logs",
                  href: base + "/logs",
                  badge: { value: 6, label: "6 failed deliveries" },
                },
                { id: "audit", label: "Audit", href: base + "/audit" },
              ],
            },
          ]}
        />
      </div>
    </div>
  );
}
