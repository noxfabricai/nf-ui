import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { DashboardBuilder } from "@noxfabric/ui";
import { readDashboardLayout } from "@noxfabric/ui/models";

const widgets = [
  { id: "a", sizes: { wide: { width: 3, height: 1 } } },
  { id: "b", sizes: { wide: { width: 12, height: 3 }, narrow: { width: 1, height: 2 } } },
  { id: "c" },
];
const defaults = readDashboardLayout(null, widgets);
const ids = (layout, breakpoint = "wide") =>
  layout.arrangements[breakpoint].map(({ id }) => id);

test("default layouts follow the widgets and derive the smaller sizes", () => {
  assert.equal(defaults.version, 1);
  assert.equal(defaults.revision, 0);
  assert.deepEqual(defaults.hidden, []);
  assert.deepEqual(defaults.arrangements, {
    wide: [
      { id: "a", width: 3, height: 1 },
      { id: "b", width: 12, height: 3 },
      { id: "c", width: 4, height: 2 },
    ],
    medium: [
      { id: "a", width: 2, height: 1 },
      { id: "b", width: 6, height: 3 },
      { id: "c", width: 2, height: 2 },
    ],
    narrow: [
      { id: "a", width: 1, height: 1 },
      { id: "b", width: 1, height: 2 },
      { id: "c", width: 2, height: 2 },
    ],
  });
});

test("a saved layout survives JSON and keeps its order, sizes and revision", () => {
  const saved = structuredClone(defaults);
  saved.revision = 7;
  saved.hidden = ["c"];
  saved.arrangements.narrow.reverse();
  saved.arrangements.wide[0].width = 5;
  assert.deepEqual(
    readDashboardLayout(JSON.parse(JSON.stringify(saved)), widgets),
    saved,
  );
});

test("a saved layout is repaired when the widgets change", () => {
  const saved = structuredClone(defaults);
  saved.arrangements.wide.reverse();
  saved.hidden = ["b", "gone"];
  const next = readDashboardLayout(saved, [
    { id: "new" },
    widgets[0],
    widgets[1],
    { id: "extra", hiddenByDefault: true },
  ]);
  assert.deepEqual(ids(next), ["b", "a", "new", "extra"]);
  assert.deepEqual(ids(next, "medium"), ["a", "b", "new", "extra"]);
  assert.deepEqual(next.hidden, ["b", "extra"]);
});

test("broken, foreign and newer data gives safe layouts", () => {
  for (const saved of [
    undefined,
    "x",
    [],
    {},
    { version: 1 },
    { version: 1, arrangements: [] },
    { ...defaults, version: 2, arrangements: { wide: [{ id: "c" }] } },
    { ...defaults, revision: -1, hidden: "a" },
  ])
    assert.deepEqual(readDashboardLayout(saved, widgets), defaults);
  const wide = [
    null,
    { id: "a", width: 99, height: 0 },
    { id: "a", width: 4, height: 4 },
    { id: "b", width: "wide", height: NaN },
    { id: "__proto__" },
  ];
  assert.deepEqual(
    readDashboardLayout({ version: 1, arrangements: { wide } }, widgets)
      .arrangements.wide,
    [
      { id: "a", width: 12, height: 1 },
      { id: "b", width: 12, height: 3 },
      { id: "c", width: 4, height: 2 },
    ],
  );
  assert.deepEqual(
    ids(readDashboardLayout(null, [widgets[0], widgets[0]])),
    ["a"],
  );
});

const html = (props) =>
  render(
    h(DashboardBuilder, {
      title: "Overview",
      filters: { region: "eu" },
      widgets: [
        { id: "ok", title: "Region", render: ({ region }) => "in " + region },
      ],
      ...props,
    }),
  );
test("the server markup has every size and no inline style", () => {
  const markup = html();
  assert.match(markup, /<h2[^>]*>Overview<\/h2>/);
  assert.match(markup, /<h3[^>]*>Region<\/h3>/);
  assert.match(markup, /in eu/);
  assert.match(
    markup,
    /data-wide-width="4" data-wide-height="2" data-medium-width="2" data-medium-height="2" data-narrow-width="2" data-narrow-height="2"/,
  );
  assert.doesNotMatch(markup, /style=/);
  assert.doesNotMatch(markup, /Customize/);
  assert.match(html({ onSave() {} }), /Customize layout/);
});

test("a widget that fails on the server leaves the others in place", () => {
  const markup = html({
    widgets: [
      {
        id: "bad",
        title: "Bad",
        render() {
          throw Error("Broken widget");
        },
      },
      { id: "ok", title: "Good", render: () => "still here" },
      { id: "late", title: "Late", isLoading: true, render: () => "early" },
      { id: "api", title: "API", error: "No data today", render: () => "old" },
    ],
  });
  assert.match(markup, /still here/);
  assert.match(markup, /No data today/);
  assert.match(markup, /Loading Late/);
  assert.doesNotMatch(markup, /Broken widget|early|old/);
});
