import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement as h, createRef } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import * as ui from "@noxfabric/ui";

const attr = (html, tag, name) =>
  html.match(new RegExp(`<${tag}\\b[^>]*?\\s${name}="([^"]*)"`))?.[1];

test("a field links its label, hint and error to the native control", () => {
  const html = render(
    h(
      ui.Field,
      { label: "URL", hint: "Use HTTPS", error: "Enter a URL", required: true },
      h(ui.TextInput, { name: "url", type: "url", "aria-describedby": "more" }),
    ),
  );
  const id = attr(html, "input", "id");
  assert.equal(attr(html, "label", "for"), id);
  assert.equal(
    attr(html, "input", "aria-describedby"),
    `more ${id}-hint ${id}-error`,
  );
  assert.ok(html.includes(`id="${id}-hint">Use HTTPS<`));
  assert.ok(html.includes(`id="${id}-error" role="alert">Enter a URL<`));
  assert.match(html, /<input[^>]* required=""/);
  assert.match(html, /<input[^>]*aria-invalid="true"/);
  assert.match(html, /<input[^>]*name="url"/);
});

test("a control keeps its own props and a name when it has another ID", () => {
  const html = render(
    h(
      ui.Field,
      { label: "Size", controlId: "size", required: true, disabled: true },
      h(ui.Select, { id: "mine", required: false, disabled: false }),
    ),
  );
  assert.equal(attr(html, "select", "id"), "mine");
  assert.equal(attr(html, "select", "aria-labelledby"), "size-label");
  assert.doesNotMatch(html, /<select[^>]*(required|disabled)/);
});

test("optional fields say so and empty messages render nothing", () => {
  const html = render(
    h(
      ui.Field,
      { label: "Notes", optional: true, error: "", hint: false },
      h(ui.TextArea, { name: "notes" }),
    ),
  );
  assert.match(html, /Optional/);
  assert.match(attr(html, "textarea", "aria-describedby"), /-optional$/);
  assert.doesNotMatch(html, /aria-invalid|role="alert"|-hint/);
  assert.match(html, /rows="3"/);
});

test("choices are native inputs with labels beside them", () => {
  const box = render(
    h(ui.Checkbox, { label: "Alerts", error: "Required", name: "alerts" }),
  );
  assert.match(box, /type="checkbox"/);
  assert.equal(attr(box, "label", "for"), attr(box, "input", "id"));
  assert.match(box, /aria-invalid="true"/);
  const toggle = render(h(ui.Switch, { label: "Scaling" }));
  assert.match(toggle, /role="switch"/);
  assert.match(toggle, /type="checkbox"/);
  const radios = render(
    h(ui.RadioGroup, {
      label: "Plan",
      name: "plan",
      defaultValue: "b",
      required: true,
      options: [
        { value: "a", label: "A" },
        { value: "b", label: "B", hint: "More" },
      ],
    }),
  );
  assert.equal(radios.match(/name="plan"/g).length, 2);
  assert.equal(radios.match(/ required=""/g).length, 2);
  assert.match(
    radios,
    /<input[^>]*checked=""[^>]*value="b"|value="b"[^>]*checked=""/,
  );
  assert.match(radios, /role="radiogroup"/);
});

test("form controls accept refs", () => {
  for (const name of ["TextInput", "TextArea", "Select", "Checkbox", "Switch"])
    assert.doesNotThrow(() =>
      render(h(ui[name], { ref: createRef(), "aria-label": name })),
    );
});

test("pagination renders links or buttons and marks the current page", () => {
  const links = render(
    h(ui.Pagination, { page: 5, pageCount: 9, pageHref: (n) => "?page=" + n }),
  );
  assert.doesNotMatch(links, /<button/);
  assert.match(
    links,
    /aria-current="page"[^>]*href="\?page=5"[^>]*><span[^>]*>Page 5</,
  );
  assert.match(links, /rel="next"[^>]*href="\?page=6"/);
  assert.deepEqual(
    [...links.matchAll(/>Page (\d+)<\/span><span aria-hidden/g)].map(
      (m) => +m[1],
    ),
    [1, 4, 5, 6, 9],
  );
  assert.equal(links.match(/…/g).length, 2);
  // A gap of one page is filled in, because it is no wider than the ellipsis.
  const near = render(
    h(ui.Pagination, { page: 4, pageCount: 5, pageHref: (n) => "?" + n }),
  );
  assert.doesNotMatch(near, /…/);
  const first = render(
    h(ui.Pagination, { page: 1, hasNext: true, onPageChange() {} }),
  );
  assert.match(first, /<button[^>]*disabled=""[^>]*><span[^>]*>Previous page</);
  assert.doesNotMatch(
    first,
    /<button[^>]*disabled=""[^>]*><span[^>]*>Next page</,
  );
  assert.match(first, /aria-live="polite">Page 1</);
  const last = render(
    h(ui.Pagination, { page: 2, pageCount: 2, pageHref: (n) => "?" + n }),
  );
  assert.match(last, /aria-disabled="true"[^>]*><span[^>]*>Next page</);
  assert.doesNotMatch(last, /href="\?3"/);
});

test("route tabs are links and in-page tabs are a tab list", () => {
  const nav = render(
    h(ui.NavTabs, {
      label: "Billing",
      current: "b",
      items: [
        { id: "a", label: "Usage", href: "/a" },
        { id: "b", label: "Invoices", href: "/b" },
      ],
    }),
  );
  assert.match(nav, /<nav[^>]*aria-label="Billing"/);
  assert.match(nav, /href="\/b" aria-current="page"/);
  assert.doesNotMatch(nav, /role="tab/);
  const tabs = render(
    h(ui.Tabs, {
      label: "Details",
      items: [
        { id: "a", label: "A", content: "First", disabled: true },
        { id: "b", label: "B", content: "Second" },
      ],
    }),
  );
  assert.match(tabs, /role="tablist" aria-label="Details"/);
  assert.match(tabs, /role="tabpanel"[^>]*>Second</);
  assert.doesNotMatch(tabs, /First|<a /);
});

test("static primitives keep native attributes and hide decoration", () => {
  assert.match(
    render(h(ui.Notice, { role: "alert", id: "n", tone: "danger" }, "Failed")),
    /^<div role="alert" id="n" data-nf-part="notice" class="nf-notice " data-tone="danger">/,
  );
  assert.match(
    render(h(ui.EmptyState, { title: "None", illustration: h("svg") })),
    /<div aria-hidden="true"><svg>/,
  );
  assert.match(render(h(ui.Panel, { title: "Usage", headingLevel: 3 })), /<h3/);
  assert.match(render(h(ui.PageHeader, { title: "Invoices" })), /<h1/);
  assert.match(
    render(
      h(ui.DescriptionList, { items: [{ term: "Region", description: 0 }] }),
    ),
    /<dt>Region<\/dt><dd>0<\/dd>/,
  );
  assert.match(
    render(h(ui.Toast, { onDismiss() {} })),
    /<div aria-live="polite" aria-atomic="true"><\/div><\/div>$/,
  );
});

test("announcements use the live region that screen readers do not skip", () => {
  const source = fileURLToPath(new URL("../packages/ui/src/", import.meta.url));
  for (const file of readdirSync(source).filter((f) => f.endsWith(".tsx")))
    assert.doesNotMatch(
      readFileSync(source + file, "utf8"),
      /<div role="status" className="nf-visually-hidden"/,
      file + " should use LiveMessage",
    );
});
