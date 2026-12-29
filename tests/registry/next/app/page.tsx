import { Button, StatusIndicator } from "@/components/nf-ui/primitives";
import { DataTable } from "@/components/nf-ui/table";
import { Follow } from "./Follow";

/** A server page with a universal item, a table described by data, and a client island. */
export default function Page() {
  return (
    <main className="bg-nf-surface">
      <StatusIndicator status="success">Operational</StatusIndicator>
      <Button tone="primary">Deploy</Button>
      <DataTable
        label="Services"
        rowKey="id"
        rows={[{ id: "api", name: "Gateway" }]}
        columns={[{ field: "name", label: "Name" }]}
      />
      <Follow />
    </main>
  );
}
