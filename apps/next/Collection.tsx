"use client";
import { useState } from "react";
import { DataTable, SplitPanel } from "@noxfabric/ui";
export function Collection() {
  const [selected, set] = useState<string[]>([]);
  const [detail, show] = useState("");
  return (
    <SplitPanel
      onClose={() => show("")}
      detail={detail && <p>Inspect {detail}</p>}
    >
      <DataTable
        label="Endpoints"
        rows={["Orders", "Invoices"]}
        columns={[{ id: "name", label: "Endpoint", render: (r) => r }]}
        rowKey={(r) => r}
        selection={selected}
        onSelection={set}
        onPreview={show}
      />
    </SplitPanel>
  );
}
