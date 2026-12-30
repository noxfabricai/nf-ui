import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { PageOutline } from "@noxfabric/ui";
import { readAuditFilters } from "@noxfabric/ui/models";
import {
  normalizeNetwork,
  reviewNetworks,
  writeAuditFilters,
} from "../packages/ui/dist/governance-models.js";

test("network normalization checks family, host bits and equivalent ranges", () => {
  assert.equal(normalizeNetwork("192.0.2.129/25").cidr, "192.0.2.128/25");
  assert.equal(
    normalizeNetwork("2001:0db8:0:12::abcd/48").cidr,
    "2001:db8::/48",
  );
  assert.equal(
    normalizeNetwork("::ffff:192.0.2.1").cidr,
    "::ffff:c000:201/128",
  );
  for (const invalid of [
    "10.0.0.256",
    "01.1.1.1",
    "10.0.0.1/33",
    ":::/64",
    "2001::/129",
    "1.2.3.4/",
  ]) {
    assert.throws(() => normalizeNetwork(invalid), undefined, invalid);
  }
  assert.equal(reviewNetworks(["0.0.0.0/0", "::/0"]).unrestricted, true);
  assert.equal(
    reviewNetworks([
      "192.0.2.0/24",
      "192.0.2.7/24",
      "192.0.2.128/25",
      "2001:db8::/32",
    ]).issues.length,
    2,
  );
});

test("audit filters preserve unrelated search parameters and normalize empty fields", () => {
  const filters = {
    ...readAuditFilters(""),
    actor: "Avery",
    requestId: "Request + 1",
    from: "2026-12-27",
  };
  const search = writeAuditFilters("theme=dark&audit.to=2026-12-30", filters);
  assert.deepEqual(readAuditFilters(search), filters);
  assert.equal(new URLSearchParams(search).get("theme"), "dark");
  assert.equal(new URLSearchParams(search).has("audit.to"), false);
});

test("PageOutline server-renders real encoded anchors and labels", () => {
  const html = renderToString(
    createElement(PageOutline, {
      items: [
        { id: "section a", label: "Overview", depth: 0 },
        { id: "props", label: "Props", depth: 1 },
      ],
    }),
  );
  assert.match(html, /aria-label="On this page"/);
  assert.match(html, /href="#section%20a"/);
  assert.match(html, /href="#props"/);
});
