import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import * as ui from "@noxfabric/ui";
import { safeHref } from "@noxfabric/ui/models";
import { pageHref } from "../packages/ui/dist/collection-models.js";

const RouterLink = (props) => h("a", { ...props, "data-router": "" });
const invoices = [
  { id: "INV-2", amount: 1284.6, url: "/invoices/INV-2" },
  { id: "INV-1", amount: null, url: "javascript:alert(1)" },
];
const table = (props) =>
  render(
    h(ui.DataTable, {
      label: "Invoices",
      rows: invoices,
      rowKey: "id",
      columns: [{ field: "id", label: "Invoice" }],
      ...props,
    }),
  );
const footer = (html) => html.match(/aria-live="polite">([^<]*)</)?.[1];

test("only URLs that cannot run code are kept", () => {
  for (const url of [
    "/a?b=1#c",
    "../a",
    "?page=2",
    "#top",
    "https://example.com",
    "mailto:a@example.com",
    "tel:+123",
  ])
    assert.equal(safeHref(url), url);
  for (const url of [
    "javascript:alert(1)",
    " JavaScript:alert(1)",
    "java\nscript:alert(1)",
    "\u0001javascript:alert(1)",
    "data:text/html,x",
    "vbscript:x",
    "blob:https://example.com/1",
    "http://[",
    "",
    "  ",
    null,
    undefined,
    4,
  ])
    assert.equal(safeHref(url), undefined);
});

test("page links keep the other parameters and the hash", () => {
  assert.equal(pageHref({ href: "/a" }, 2), "/a?page=2");
  assert.equal(
    pageHref({ href: "/a?status=open&page=9#list" }, 2),
    "/a?status=open&page=2#list",
  );
  assert.equal(pageHref({ href: "?q=a%26b", param: "p" }, 3), "?q=a%26b&p=3");
});

test("server tables show the range for known and unknown totals", () => {
  const server = { mode: "server", pageSize: 2, pageHref: { href: "/i" } };
  const known = table({ ...server, page: 600, total: 1205 });
  assert.equal(footer(known), "1,199–1,200 of 1,205");
  assert.match(known, /aria-rowcount="1206"/);
  assert.match(known, /aria-rowindex="1200"/);
  assert.match(known, /href="\/i\?page=599"/);
  assert.match(known, /href="\/i\?page=601"/);

  const open = table({ ...server, page: 2, hasNext: true });
  assert.equal(footer(open), "3–4 of more than 4");
  assert.match(open, /aria-rowcount="-1"/);
  assert.match(open, /href="\/i\?page=3"/);

  const last = table({ ...server, page: 2, hasNext: false });
  assert.equal(footer(last), "3–4 of 4");
  assert.match(last, /aria-rowcount="5"/);
  assert.doesNotMatch(last, /page=3/);

  const unstated = table({ ...server, page: 2 });
  assert.equal(footer(unstated), "3–4");
  assert.doesNotMatch(unstated, /page=3/);

  // A page past the end leads back to the last page that exists.
  const past = table({ ...server, rows: [], page: 99, total: 5 });
  assert.equal(footer(past), "0 of 5");
  assert.match(past, /href="\/i\?page=3"[^>]*><span[^>]*>Previous page</);
  assert.match(past, /No records/);

  // The rows of a page are never sliced again.
  const all = table({ ...server, page: 3, total: 9, pageSize: 1 });
  assert.equal(all.match(/aria-rowindex/g).length, 2);
});

test("unpaged tables state what is missing and have no pager", () => {
  const some = table({ mode: "unpaged", total: 1204 });
  assert.equal(footer(some), "1–2 of 1,204");
  assert.doesNotMatch(some, /<nav/);
  assert.equal(
    footer(table({ mode: "unpaged", hasNext: true })),
    "1–2 of more than 2",
  );
  assert.equal(footer(table({ mode: "unpaged" })), undefined);
});

test("client tables keep their pager and column controls", () => {
  const rows = Array.from({ length: 1500 }, (_, i) => ({ id: "r" + i }));
  const paged = table({ rows, page: 2, onPageChange() {} });
  assert.equal(footer(paged), "26–50 of 1500");
  assert.match(paged, /<button[^>]*><span[^>]*>Next page</);
  assert.match(paged, /aria-label="Pin Invoice"/);
  assert.match(paged, /aria-label="Resize Invoice"/);
  assert.doesNotMatch(table({}), /<nav/);
  const server = table({ mode: "server", total: 2 });
  assert.doesNotMatch(server, /Pin Invoice|Resize Invoice/);
  const pinned = table({ mode: "server", total: 2, columnFeatures: ["pin"] });
  assert.match(pinned, /Pin Invoice/);
  assert.doesNotMatch(pinned, /Resize Invoice/);
});

test("field columns format values, link safe URLs and mark missing values", () => {
  const html = table({
    linkComponent: RouterLink,
    columns: [
      { field: "id", label: "Invoice", hrefField: "url" },
      {
        field: "amount",
        label: "Amount",
        format: { type: "currency", currency: "USD" },
      },
    ],
  });
  assert.match(
    html,
    /<a [^>]*href="\/invoices\/INV-2" data-router="">INV-2<\/a>/,
  );
  assert.doesNotMatch(html, /javascript/);
  assert.match(html, /data-align="end">\$1,284\.60</);
  assert.match(html, /No value</);

  const cell = (value, format, props) =>
    table({
      rows: [{ id: "a", value }],
      columns: [{ field: "value", label: "Value", format }],
      ...props,
    }).match(/class="nf-cell"[^>]*>(.*?)<\/div>/)[1];
  const time = Date.UTC(2026, 11, 1, 23, 30);
  const stamp =
    'dateTime="2026-12-01T23:30:00.000Z" title="2026-12-01T23:30:00.000Z"';
  for (const value of [time, new Date(time), "2026-12-01T23:30:00Z"])
    assert.equal(
      cell(value, { type: "date-time" }),
      `<time ${stamp}>Dec 1, 2026, 23:30 UTC</time>`,
    );
  assert.match(cell(new Date(time)), /Dec 1, 2026, 23:30 UTC/);
  assert.match(
    cell(time, { type: "date", timeZone: "Asia/Tokyo" }),
    />Dec 2, 2026</,
  );
  assert.equal(cell("soon", { type: "date" }), "soon");
  assert.equal(cell("n/a", { type: "number" }), "n/a");
  assert.equal(cell("12345.5", { type: "number" }), "12,345.5");
  assert.equal(cell(182, { type: "number", unit: "millisecond" }), "182 ms");
  assert.equal(cell(0), "0");
  assert.equal(cell(false), "No");
  assert.equal(
    cell(1234.5, { type: "number" }, { locale: "de-DE" }),
    "1.234,5",
  );
  const values = { paid: { label: "Paid", status: "success" } };
  assert.match(cell("paid", { type: "status", values }), /success.*Paid/);
  assert.match(
    cell("constructor", { type: "status", values }),
    /neutral.*constructor/,
  );
  assert.equal(cell("<b>"), "&lt;b&gt;");
});

test("rows get a named link and are not wrapped in one", () => {
  const html = table({ rowHref: "url", linkComponent: RouterLink });
  assert.match(
    html,
    /<td><a [^>]*href="\/invoices\/INV-2" aria-label="Open INV-2"/,
  );
  assert.equal(html.match(/>Open<\/a>/g).length, 1);
  assert.doesNotMatch(html, /<a[^>]*><t[rd]/);
  const both = table({ rowHref: (r) => "/x/" + r.id, onPreview() {} });
  assert.match(both, /aria-label="Preview INV-1"/);
  assert.match(both, /href="\/x\/INV-1"/);
});

test("navigation renders links, buttons or headings and describes counts", () => {
  const items = [
    {
      id: "delivery",
      label: "Delivery",
      children: [
        {
          id: "logs",
          label: "Logs",
          href: "/logs",
          badge: { value: 3, label: "3 failed deliveries" },
        },
      ],
    },
  ];
  const nav = (props) =>
    render(
      h(ui.Navigation, { items, current: "logs", workspace: "test", ...props }),
    );
  const html = nav({ linkComponent: RouterLink });
  const [tag] = html.match(/<a [^>]*aria-describedby[^>]*>/);
  assert.match(tag, /href="\/logs" aria-label="Logs"/);
  assert.match(tag, /aria-current="page"/);
  assert.match(tag, /data-router/);
  const id = tag.match(/aria-describedby="([^"]*)"/)[1];
  assert.ok(html.includes(`id="${id}" hidden="">3 failed deliveries<`));
  assert.match(html, /role="group" aria-label="Delivery"/);
  assert.match(html, /<li><span[^>]*title="Delivery"/);
  assert.doesNotMatch(html, /<button[^>]*title="Delivery"/);
  assert.match(nav({ onNavigate() {} }), /<button[^>]*title="Delivery"/);
  assert.match(nav({ collapsed: true }), /nf-visually-hidden">Delivery</);
});

test("link primitives accept a framework link and stay native without one", () => {
  const items = [
    { id: "a", label: "Billing", href: "/billing" },
    { id: "b", label: "2026" },
    { id: "c", label: "December", href: "/billing/12" },
  ];
  const crumbs = render(h(ui.Breadcrumbs, { items }));
  assert.match(crumbs, /^<nav aria-label="Breadcrumbs"[^>]*><ol>/);
  assert.match(crumbs, /<a href="\/billing">Billing<\/a>/);
  assert.match(crumbs, /<span>2026<\/span>/);
  assert.equal(crumbs.match(/aria-current="page"/g).length, 1);
  assert.match(crumbs, /aria-current="page">December/);
  const button = render(
    h(ui.LinkButton, { href: "/new", tone: "primary", download: true }, "New"),
  );
  assert.match(button, /^<a [^>]*href="\/new"/);
  assert.match(button, /download=""/);
  assert.match(button, /data-tone="primary"/);
  const linkComponent = RouterLink;
  for (const element of [
    h(ui.Breadcrumbs, { items, linkComponent }),
    h(ui.LinkButton, { href: "/", linkComponent }, "Home"),
    h(ui.NavTabs, { label: "Tabs", items: [items[0]], linkComponent }),
    h(ui.Pagination, {
      page: 1,
      hasNext: true,
      pageHref: String,
      linkComponent,
    }),
  ])
    assert.match(render(element), /data-router/);
});
