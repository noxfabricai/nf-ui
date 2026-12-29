import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { renderToString } from "react-dom/server";
import { ResourceTree, ServiceTopology } from "@noxfabric/ui";

/** Counts how often a render reads one field of the given records. */
function counted(records, field) {
  let reads = 0;
  return {
    reads: () => reads,
    records: records.map((record) => {
      const value = record[field];
      return Object.defineProperty({ ...record }, field, {
        enumerable: true,
        get() {
          reads++;
          return value;
        },
      });
    }),
  };
}
const list = (length, make) => Array.from({ length }, (_, i) => make(i));

test("ServiceTopology reads each call a fixed number of times", () => {
  const readsPerEdge = (size) => {
    const edges = counted(
      list(size * 2, (i) => ({
        from: "s" + (i % (size - 1)),
        to: "s" + ((i % (size - 1)) + 1),
      })),
      "from",
    );
    const services = list(size, (i) => ({
      id: "s" + i,
      label: "Service " + i,
      latencyMs: 1,
      requestsPerSecond: 1,
      failurePercent: 0,
      tracesHref: "#",
    }));
    renderToString(h(ServiceTopology, { services, edges: edges.records }));
    return edges.reads() / edges.records.length;
  };
  const few = readsPerEdge(20);
  assert(few < 10);
  assert(readsPerEdge(400) <= few + 1);
});
test("ResourceTree reads each row a fixed number of times", () => {
  const readsPerRow = (size) => {
    const rows = counted(
      list(size, (i) => ({ id: "r" + i, label: "Row " + i })),
      "id",
    );
    renderToString(
      h(ResourceTree, {
        roots: rows.records,
        load: async () => [],
        value: [],
        onChange() {},
      }),
    );
    return rows.reads() / size;
  };
  assert.equal(readsPerRow(2000), readsPerRow(20));
});
