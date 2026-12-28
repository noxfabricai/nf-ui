import type { ComponentType } from "react";
import { createRoot } from "react-dom/client";

/** The same console, rendered with the copied and with the packaged parts. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Parts = Record<string, ComponentType<any>>;

const spans = [
  { id: "gateway", label: "Gateway", start: 0, durationMs: 486 },
  {
    id: "delivery",
    parentId: "gateway",
    label: "Delivery",
    start: 72,
    durationMs: 382,
    failed: true,
  },
];

function Sample({ parts }: { parts: Parts }) {
  const {
    Theme,
    Button,
    ChartPanel,
    DataTable,
    DiffViewer,
    Field,
    Metric,
    Notice,
    Panel,
    StatusIndicator,
    TextInput,
    TraceWaterfall,
  } = parts;
  return ["light", "dark"].flatMap((theme) =>
    ["comfortable", "compact"].map((density) => (
      <Theme key={theme + density} theme={theme} density={density}>
        <Panel title="Delivery" description="Requests in eu-west">
          <StatusIndicator status="success">Operational</StatusIndicator>
          <Metric label="Delivered" value="10,511" detail="90.8%" />
          <Notice tone="warning" title="Queue is slow">
            Retries take longer than usual.
          </Notice>
          <Field label="Region">
            <TextInput defaultValue="eu-west" />
          </Field>
          <Button tone="primary">Save</Button>
          <Button tone="danger">Delete</Button>
        </Panel>
        <DataTable
          label="Services"
          rowKey="id"
          rows={[
            { id: "api", name: "Gateway", cost: 412.5 },
            { id: "queue", name: "Queue", cost: 88 },
          ]}
          columns={[
            { field: "name", label: "Name" },
            { field: "cost", label: "Cost", format: { type: "number" } },
          ]}
        />
        <TraceWaterfall spans={spans} />
        <DiffViewer before={{ replicas: 1 }} after={{ replicas: 2 }} />
        <ChartPanel
          title="Requests"
          series={[
            {
              id: "requests",
              label: "Requests",
              unit: "req/s",
              points: [
                { time: 0, value: 12 },
                { time: 60000, value: 18 },
              ],
            },
          ]}
          range={{ start: 0, end: 120000, zone: "UTC" }}
        />
      </Theme>
    )),
  );
}
export const render = (parts: Parts) =>
  createRoot(document.getElementById("root")!).render(<Sample parts={parts} />);
