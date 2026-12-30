"use client";
import { useState } from "react";
import {
  DataTable,
  SplitPanel,
  ChartPanel,
  JSONInspector,
} from "@noxfabric/ui";
export function Collection() {
  const [selected, set] = useState<string[]>([]);
  const [detail, show] = useState("");
  return (
    <>
      <ChartPanel
        title="Latency"
        buckets={4}
        range={{ start: 0, end: 4000, zone: "UTC" }}
        series={[
          {
            id: "api",
            label: "API",
            unit: "ms",
            points: [
              { time: 0, value: 42 },
              { time: 1000, value: 38 },
              { time: 3000, value: 51 },
            ],
          },
        ]}
      />
      <SplitPanel
        onClose={() => show("")}
        detail={
          detail && (
            <>
              <p>Inspect {detail}</p>
              <JSONInspector value={{ endpoint: detail }} />
            </>
          )
        }
      >
        <DataTable
          label="Endpoints"
          rows={["Orders", "Invoices"]}
          columns={[{ id: "name", label: "Endpoint", render: (r) => r }]}
          rowKey={(r) => r}
          selection={selected}
          onSelectionChange={set}
          onPreview={show}
        />
      </SplitPanel>
    </>
  );
}
