import { useEffect, useRef, useState } from "react";
import {
  Button,
  ChartPanel,
  DataTable,
  Dialog,
  Field,
  TextInput,
  Theme,
} from "@noxfabric/ui";

const rows = [
  { id: "vm-1", name: "edge-1" },
  { id: "vm-2", name: "edge-2" },
];
const columns = [{ field: "name" as const, label: "Name" }];
const start = Date.UTC(2025, 0, 1);

export function App() {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [refsReady, setRefsReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    setRefsReady(
      buttonRef.current instanceof HTMLButtonElement &&
        inputRef.current instanceof HTMLInputElement,
    );
  }, []);

  return (
    <Theme theme="light">
      <main>
        <h1>React 18 resources</h1>
        <p role="status">{refsReady ? "Refs ready" : "Waiting for hydration"}</p>
        <Field label="Filter resources">
          <TextInput
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </Field>
        <Button ref={buttonRef} onClick={() => setOpen(true)}>
          Open dialog
        </Button>
        <DataTable
          label="Resources"
          mode="client"
          rows={rows.filter((row) => row.name.includes(query))}
          columns={columns}
          rowKey="id"
        />
        <ChartPanel
          title="Request rate"
          range={{ start, end: start + 3_600_000, zone: "UTC" }}
          series={[
            {
              id: "requests",
              label: "Requests",
              unit: "requests",
              points: [
                { time: start, value: 4 },
                { time: start + 1_800_000, value: 8 },
              ],
            },
          ]}
        />
        {open && (
          <Dialog title="React 18 dialog" onClose={() => setOpen(false)}>
            <Button onClick={() => setOpen(false)}>Close dialog</Button>
          </Dialog>
        )}
      </main>
    </Theme>
  );
}
