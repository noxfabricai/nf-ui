/**
 * Documented data sizes for the components that show a lot of data. The data is
 * the same on every run. Each case renders once, then runs one interaction.
 */
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ChartPanel,
  DataTable,
  DiffViewer,
  JSONInspector,
  LiveLogViewer,
  ResourceTree,
  ServiceTopology,
  Theme,
  TraceWaterfall,
} from "@noxfabric/ui";
import "@noxfabric/ui/styles.css";

const list = (length, make) => Array.from({ length }, (_, i) => make(i));
const start = Date.UTC(2026, 0, 1);
const hour = 3600000;
const regions = ["eu-west", "us-east", "ap-south"];
const levels = ["info", "warn", "error"];

const records = list(10000, (i) => ({
  id: "res_" + i,
  name: "service-" + i,
  region: regions[i % 3],
  owner: "team-" + (i % 40),
  status: i % 7 ? "running" : "failed",
  requests: (i * 7919) % 100000,
  cost: ((i * 104729) % 100000) / 100,
  updated: new Date(start + i * 60000).toISOString(),
}));
const columns = [
  { field: "name", label: "Name" },
  { field: "region", label: "Region" },
  { field: "owner", label: "Owner" },
  {
    field: "status",
    label: "Status",
    format: {
      type: "status",
      values: {
        running: { label: "Running", status: "success" },
        failed: { label: "Failed", status: "danger" },
      },
    },
  },
  { field: "requests", label: "Requests", format: { type: "number" } },
  { field: "cost", label: "Cost", format: { type: "currency", currency: "USD" } },
  { field: "updated", label: "Updated", format: { type: "date-time" } },
];
const logs = (from, count) =>
  list(count, (n) => ({
    id: "log_" + (from + n),
    time: start + (from + n) * 250,
    level: levels[(from + n) % 3],
    message: `Request ${from + n} took ${((from + n) * 37) % 900} ms in ${regions[(from + n) % 3]}`,
    data: { attempt: n % 3 },
  }));
const spans = (count) =>
  list(count, (i) => ({
    id: "span_" + i,
    parentId: i ? "span_" + Math.floor((i - 1) / 4) : undefined,
    label: "Operation " + i,
    start: i * 3,
    durationMs: 40 + ((i * 31) % 400),
    failed: i % 50 === 49,
    metadata: { region: regions[i % 3] },
  }));
const payload = {
  records: list(600, (i) => ({
    id: i,
    name: "service-" + i,
    region: regions[i % 3],
    tags: ["a", "b"],
  })),
};
const resources = list(5000, (i) => ({
  id: "resource_" + i,
  label: "Resource " + i,
}));
const loadNothing = () => Promise.resolve([]);
const range = { start, end: start + 240 * hour, zone: "UTC" };
const series = list(6, (s) => ({
  id: "series_" + s,
  label: "Service " + s,
  unit: "req/s",
  points: list(20000, (i) => ({
    time: start + i * 43200,
    value: 50 + 40 * Math.sin(i / 900 + s),
  })),
}));
const services = list(500, (i) => ({
  id: "svc_" + i,
  label: "Service " + i,
  latencyMs: (i * 13) % 400,
  requestsPerSecond: (i * 29) % 900,
  failurePercent: i % 5,
  tracesHref: "#" + i,
}));
const edges = list(2000, (i) => ({
  from: "svc_" + ((i * 7) % 400),
  to: "svc_" + (((i * 7) % 400) + 1 + (i % 99)),
}));
const config = (changed) =>
  Object.fromEntries(
    list(2000, (i) => [
      "setting_" + String(i).padStart(4, "0"),
      changed && i % 40 === 0 ? "changed-" + i : "value-" + i,
    ]),
  );
const before = config(false),
  after = config(true);

let sink;
const subscribe = (next) => {
  sink = next;
  next.append(logs(0, 10000));
  return () => {};
};
function Table(props) {
  const [selection, setSelection] = useState([]);
  return (
    <DataTable
      label="Resources"
      rowKey="id"
      columns={columns}
      selection={selection}
      onSelectionChange={setSelection}
      {...props}
    />
  );
}
const thousand = records.slice(0, 1000);
function Tree() {
  const [value, setValue] = useState([]);
  return (
    <ResourceTree
      roots={resources}
      load={loadNothing}
      value={value}
      onChange={setValue}
    />
  );
}

const root = document.getElementById("root");
const all = (selector) => root.querySelectorAll(selector);
const button = (name) =>
  [...all("button")].find(
    (node) => (node.getAttribute("aria-label") ?? node.textContent) === name,
  );
const click = (find) => () => find().click();
const type = (find, value) => () => {
  const input = find();
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  ).set.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
};
const frame = () => new Promise(requestAnimationFrame);

const cases = [
  {
    component: "DataTable",
    size: "10,000 rows, virtual scrolling",
    interaction: "Scroll to the middle",
    element: <Table rows={records} virtual />,
    act: () => {
      const scroll = root.querySelector(".nf-overflow");
      scroll.scrollTop = 240000;
      scroll.dispatchEvent(new Event("scroll", { bubbles: true }));
    },
    done: () => root.textContent.includes("service-5000"),
  },
  {
    component: "DataTable",
    size: "1,000 rows on one page",
    interaction: "Select a row",
    element: <Table rows={thousand} />,
    act: click(() => all('tbody input[type="checkbox"]')[500]),
    done: () => all('[aria-selected="true"]').length === 1,
  },
  {
    component: "LiveLogViewer",
    size: "10,000 records",
    interaction: "Receive 100 records",
    element: <LiveLogViewer subscribe={subscribe} capacity={10000} />,
    ready: () => root.textContent.includes("Request 9999 "),
    stream: () => sink.append(logs(10000, 100)),
    done: () => root.textContent.includes("Request 10099 "),
  },
  {
    component: "TraceWaterfall",
    size: "2,000 spans",
    interaction: "Select a span",
    element: <TraceWaterfall spans={spans(2000)} />,
    act: click(() => all("button.nf-span")[1000]),
    done: () => all('button.nf-span[aria-pressed="true"]').length === 1,
  },
  {
    component: "JSONInspector",
    size: "4,802 values",
    interaction: "Search for a value",
    element: <JSONInspector value={payload} />,
    act: type(() => root.querySelector('input[type="search"]'), "service-599"),
    done: () => all(".nf-json button").length > 600,
  },
  {
    component: "ResourceTree",
    size: "5,000 rows",
    interaction: "Move the focus",
    element: <Tree />,
    act: () =>
      all('[role="treeitem"]')[2500].dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
      ),
    done: () => document.activeElement === all('[role="treeitem"]')[2501],
  },
  {
    component: "ChartPanel",
    size: "6 series of 20,000 samples",
    interaction: "Move the pointer",
    element: (
      <ChartPanel title="Requests" series={series} range={range} buckets={60} />
    ),
    act: () => {
      const plot = root.querySelector(".nf-plot"),
        box = plot.getBoundingClientRect();
      plot.dispatchEvent(
        new PointerEvent("pointermove", {
          clientX: box.left + box.width / 2,
          bubbles: true,
        }),
      );
    },
    done: () => root.querySelector('input[type="range"]').value === "30",
  },
  {
    component: "ServiceTopology",
    size: "500 services, 2,000 calls",
    interaction: "Select a service",
    element: <ServiceTopology services={services} edges={edges} />,
    act: click(() => all(".nf-map button")[250]),
    done: () =>
      all(".nf-map button")[250].getAttribute("aria-pressed") === "true",
  },
  {
    component: "DiffViewer",
    size: "2,002 lines, 50 changed",
    interaction: "Go to the next change",
    element: <DiffViewer before={before} after={after} />,
    act: click(() => button("Next change")),
    done: () => root.querySelector("output").textContent.includes("2 of"),
  },
];

/**
 * Milliseconds from the start of the work to the end of the layout after the
 * first change of the page. Script and styles are included, painting is not.
 */
function time(run, { nextFrame } = {}) {
  return new Promise((resolve) => {
    let from;
    // React applies pointer and scroll updates later, so wait for the change.
    const observer = new MutationObserver(() => {
      observer.disconnect();
      root.getBoundingClientRect();
      resolve(performance.now() - from);
    });
    observer.observe(root, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    });
    // The log viewer collects records until the next frame. Waiting is not work.
    if (nextFrame) requestAnimationFrame(() => (from = performance.now()));
    from = performance.now();
    run();
  });
}
async function measure(index) {
  const test = cases[index];
  const instance = createRoot(root);
  const until = async (check, what) => {
    for (let i = 0; i < 300; i++) {
      if (check()) return;
      await frame();
    }
    throw Error(test.component + " did not " + what);
  };
  const show = () => instance.render(<Theme>{test.element}</Theme>);
  await frame();
  let render = await time(show);
  // The first records arrive in the frame after the empty viewer.
  if (test.stream) render += await time(() => {}, { nextFrame: true });
  await until(test.ready ?? (() => true), "get ready");
  // Lets effects and layout observers of the first render finish.
  await frame();
  await frame();
  const interaction = await time(test.stream ?? test.act, {
    nextFrame: !!test.stream,
  });
  await until(test.done, "finish the interaction");
  const nodes = all("*").length;
  instance.unmount();
  await frame();
  return { render, interaction, nodes };
}
window.benchmarks = {
  cases: cases.map(({ component, size, interaction }) => ({
    component,
    size,
    interaction,
  })),
  measure,
};
