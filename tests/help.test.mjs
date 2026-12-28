import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { HelpPanel } from "@noxfabric/ui";
import { findHelpTopic } from "@noxfabric/ui/models";

const topic = (id, ...routes) => ({ id, title: "Topic " + id, routes });
const html = (props) =>
  render(
    h(
      HelpPanel,
      {
        open: true,
        onClose() {},
        route: "/databases/1",
        fallbackHref: "https://docs.example.com",
        topics: [],
        ...props,
      },
      h("p", null, "Page"),
    ),
  );

test("a route gets the topic that matches it most closely", () => {
  const topics = [
    topic("all", "/**"),
    topic("tree", "/databases/**"),
    topic("one", "/databases/*"),
    topic("new", "/databases/new"),
    topic("list", "/databases", "/stores/"),
    topic("late", "/databases/new"),
    topic("backups", "/*/*/backups"),
  ];
  const id = (route) => findHelpTopic(topics, route)?.id;
  assert.equal(id("/databases"), "list");
  assert.equal(id("/stores?page=2#top"), "list");
  assert.equal(id("/databases/1/"), "one");
  assert.equal(id("/databases/new"), "new");
  assert.equal(id("/databases/1/backups"), "tree");
  assert.equal(id("/queues/1/backups"), "backups");
  assert.equal(id("/"), "all");
  assert.equal(findHelpTopic(topics.slice(2), "/"), undefined);
  assert.equal(findHelpTopic([{ id: "x", title: "x" }], "/x"), undefined);
});

test("closed help renders only the page", () => {
  const markup = html({ open: false, topics: [topic("a", "/**")] });
  assert.match(markup, /<p>Page<\/p>/);
  assert.doesNotMatch(markup, /complementary|Topic a/);
});

test("a topic shows its sections, code and safe links", () => {
  const markup = html({
    topics: [
      {
        ...topic("a", "/databases/*"),
        href: "https://docs.example.com/a",
        sections: [
          {
            id: "s",
            title: "Install",
            href: "/docs/a#s",
            examples: [{ id: "1", label: "With npm", code: "npm i <name>" }],
          },
          { id: "t", title: "Unsafe", href: "javascript:alert(1)" },
        ],
        related: ["b", "gone"],
      },
      { ...topic("b"), href: "/docs/b" },
    ],
  });
  assert.match(markup, /role="complementary"[^>]*aria-label="Help"/);
  assert.match(markup, /<h3[^>]*>Topic a<\/h3>/);
  assert.match(markup, /<h4[^>]*>Install<\/h4>/);
  assert.match(markup, /<code>npm i &lt;name&gt;<\/code>/);
  assert.match(markup, />Copy: With npm</);
  assert.match(markup, /href="\/docs\/a#s" target="_blank" rel="noopener"/);
  assert.match(markup, /href="https:\/\/docs\.example\.com\/a"/);
  assert.match(markup, /<a href="\/docs\/b">Topic b<\/a>/);
  assert.doesNotMatch(markup, /javascript|gone/);
});

test("unavailable help links to the documentation", () => {
  const link = /href="https:\/\/docs\.example\.com"/;
  const none = html();
  assert.match(none, /no help for this page yet/);
  assert.match(none, link);
  const topics = [topic("a", "/**")];
  const missing = html({ topics, target: { topic: "x" } });
  assert.match(missing, /topic is not available/);
  assert.match(missing, /Help for this page/);
  assert.match(missing, link);
  assert.match(
    html({ topics, target: { topic: "a", section: "x" } }),
    /linked section is not available.*/,
  );
  const failed = html({ error: "Offline", onRetry() {} });
  assert.match(failed, /role="alert".*Offline.*Retry/);
  assert.match(failed, link);
  const loading = html({ isLoading: true, error: "Offline" });
  assert.match(loading, /aria-busy="true".*Loading help/);
  assert.doesNotMatch(loading, /no help|Offline/);
  // Without a safe address there is no link, and no promise of one.
  assert.doesNotMatch(
    html({ fallbackHref: "javascript:alert(1)" }),
    /<a |documentation/,
  );
});
