import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { Inbox, LocaleProvider } from "@noxfabric/ui";

const priya = { name: "Priya Nair", address: "priya@acme.example" };
const mail = (id, rest) => ({
  id,
  from: priya,
  subject: "Subject " + id,
  sentAt: "2026-12-28T15:12:00Z",
  ...rest,
});
const query = {
  folder: "inbox",
  search: "",
  filters: [],
  sort: "newest",
  page: 1,
};
const base = {
  folders: [
    { id: "inbox", label: "Inbox", role: "inbox", unread: 1 },
    { id: "work", label: "Work" },
    { id: "vip", label: "VIP", kind: "label" },
  ],
  mail: [mail("1"), mail("2", { read: true })],
  query,
  onQueryChange() {},
};
const html = (props) => render(h(Inbox, { ...base, ...props }));
const message = (rest) => ({
  id: "m",
  from: priya,
  to: [{ address: "ada@acme.example" }],
  sentAt: "2026-12-28T15:12:00Z",
  ...rest,
});
const opened = (rest, props) =>
  html({
    selected: "1",
    thread: { id: "1", subject: "Hello", messages: [message(rest)] },
    ...props,
  });

test("only the actions that the host supports have controls", () => {
  const plain = opened({ text: "Hi" });
  for (const name of [
    "Archive",
    "Move to",
    "Mark as read",
    "Star",
    "Delete",
    "Reply",
    "Forward",
    "Compose",
    "Select all on this page",
  ])
    assert.ok(
      !plain.includes(`"${name}"`) && !plain.includes(`>${name}<`),
      name,
    );
  const full = html({ onArchive() {}, onDelete() {}, selection: ["1"] });
  assert.match(full, /aria-label="Archive"/);
  assert.match(full, /aria-label="Delete"/);
  assert.doesNotMatch(full, /aria-label="Move to"/);
});

test("the host decides the order and the times follow the locale", () => {
  const list = html({ now: "2026-12-28T20:00:00Z" });
  assert.ok(list.indexOf("Subject 1") < list.indexOf("Subject 2"));
  assert.match(list, />15:12</);
  assert.match(
    list,
    /dateTime="2026-12-28T15:12:00.000Z" title="2026-12-28T15:12:00.000Z"/,
  );
  const berlin = render(
    h(
      LocaleProvider,
      { locale: "de-DE", timeZone: "Europe/Berlin" },
      h(Inbox, { ...base, now: "2026-12-28T20:00:00Z" }),
    ),
  );
  assert.match(berlin, />16:12</);
  // A time without a zone would differ between the server and the browser.
  assert.match(
    html({ mail: [mail("1", { sentAt: "2026-12-28T15:12" })] }),
    /Time not available/,
  );
});

test("text of a message is never read as markup", () => {
  const output = opened({ text: '<img src=x onerror="alert(1)">' });
  assert.match(output, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
  assert.doesNotMatch(output, /<img|<iframe/);
});

test("formatted mail runs in a frame without scripts, origin or remote content", () => {
  const output = opened(
    {
      sanitizedHtml:
        '<script>alert(1)</script><img src="https://mail.example.com/open.gif">',
    },
    { remoteImages: "ask" },
  );
  const frame = output.match(/<iframe[^>]*>/)[0];
  const sandbox = frame.match(/sandbox="([^"]*)"/)[1].split(" ");
  assert.deepEqual(sandbox, ["allow-popups", "allow-popups-to-escape-sandbox"]);
  assert.match(frame, /referrerPolicy="no-referrer"/i);
  const source = frame.match(/srcDoc="([^"]*)"/i)[1];
  const policy = source.match(
    /content=&quot;(default-src[^&]*(?:&#x27;[^&]*)*)/,
  );
  assert.ok(policy);
  assert.match(source, /default-src &#x27;none&#x27;/);
  assert.match(source, /img-src data:;/);
  // The policy stands before everything that the message contains.
  assert.ok(
    source.indexOf("Content-Security-Policy") < source.indexOf("alert"),
  );
  assert.match(output, /Images from other servers are blocked/);
  assert.match(output, />Show images</);
  assert.doesNotMatch(
    opened({ sanitizedHtml: '<img src="//x.example/a.png">' }),
    />Show images</,
  );
  // Plain text comes first when there are both.
  assert.doesNotMatch(
    opened({ text: "Hi", sanitizedHtml: "<b>Hi</b>" }),
    /<iframe/,
  );
});

test("names cannot reverse their text to hide a file type", () => {
  const output = opened(
    {
      from: { name: "Ann\u202e", address: "ann@acme.example" },
      text: "Hi",
      attachments: [{ id: "a", name: "report\u202efdp.exe" }],
    },
    { onDownload() {} },
  );
  assert.doesNotMatch(output, /[\u202a-\u202e\u2066-\u2069]/);
  assert.match(output, /reportfdp\.exe/);
});

test("content of another message is not shown", () => {
  const output = html({
    selected: "1",
    thread: {
      id: "2",
      subject: "Other",
      messages: [message({ text: "Secret" })],
    },
    isThreadLoading: true,
  });
  assert.doesNotMatch(output, /Secret|Other/);
  assert.match(output, /Subject 1/);
});

test("pages work with and without a known total", () => {
  const next = (output) =>
    output.match(/<button[^>]*aria-label="Next page"[^>]*>/i)?.[0];
  assert.equal(next(html({ total: 2 })), undefined);
  assert.match(html({ total: 40, pageSize: 2 }), /1–2 of 40/);
  assert.ok(!/disabled/.test(next(html({ hasNext: true }))));
  assert.match(html({ hasNext: true, pageSize: 2 }), /1–2</);
});

test("loading, failed, empty and filtered lists differ", () => {
  assert.match(html({ mail: [], isLoading: true }), /nf-mail-skeleton/);
  const failed = html({ mail: [], error: "Offline", onRetry() {} });
  assert.match(failed, /Offline/);
  assert.doesNotMatch(failed, /No messages/);
  assert.match(html({ mail: [], query: { ...query, search: "x" } }), /Clear/);
  // The last known mail stays during a refresh.
  assert.match(html({ isLoading: true }), /Subject 1/);
});
