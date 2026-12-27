import { Theme, Metric, StatusIndicator, Button } from "@noxfabric/ui";
import "@noxfabric/ui/styles.css";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/instrument-sans/index.css";
import "@fontsource/commit-mono/400.css";
import {
  Mail,
  ScanLine,
  Bookmark,
  Plus,
  Settings2,
  PanelLeftClose,
  PanelLeftOpen,
  Moon,
  Sun,
  CircleHelp,
  Download,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Search,
  ListFilter,
  Columns3,
  CalendarDays,
  ArrowDown,
  ArrowUp,
  Copy,
  X,
  ArrowLeft,
  ExternalLink,
  Building2,
  Activity,
  TriangleAlert,
  Menu,
} from "lucide-react";
import "./style.css";
const brand = "nf-ui",
  states = ["Delivered", "Bounced", "Deferred", "Failed"];
const names =
  "olivia chen james sophia lucas emma noah mia ethan isabella alex harper liam amelia leo".split(
    " ",
  );
const domains =
  "gmail.com acme.io outlook.com stripe.com example.com linear.app hey.com vercel.com".split(
    " ",
  );
const subjects = [
  "Welcome to Acme",
  "Your invoice #INV-2048",
  "Reset your password",
  "Verify your email address",
  "Your weekly digest",
  "Payment received",
  "New sign-in detected",
  "Confirm your subscription",
  "Your order has shipped",
  "Team invitation",
  "Your verification code",
];
const fields = {
  to: "Recipient",
  subject: "Subject",
  status: "Status",
  id: "Message ID",
  time: "Time",
};
const fmt = (n) => n.toLocaleString("en-US"),
  iso = (m) => new Date(m.time).toISOString();
let seed = 41;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const weights = Array.from({ length: 96 }, (_, i) =>
  Math.round(
    28 +
      random() * 65 +
      Math.sin(i * 0.19) ** 2 * 85 +
      Math.exp(-((i - 67) ** 2) / 80) * 92,
  ),
);
const day = 86400000,
  base = Date.now();
const data = weights
  .flatMap((n, i) =>
    Array.from({ length: n }, (_, j) => {
      const r = random(),
        k = Math.floor(random() * 10000);
      return {
        id:
          "msg_01J" +
          Math.floor(random() * 36 ** 7)
            .toString(36)
            .toUpperCase(),
        to: names[k % 15] + (k % 3 ? "" : ".lee") + "@" + domains[k % 8],
        subject: subjects[k % 11],
        status: states[r < 0.91 ? 0 : r < 0.955 ? 1 : r < 0.985 ? 2 : 3],
        time: base - day + ((i + j / n) * day) / 96,
      };
    }),
  )
  .reverse();
data.slice(0, 11).forEach((m, i) =>
  Object.assign(m, {
    to:
      [
        "olivia.martin",
        "james",
        "sophia.chen",
        "lucas",
        "emma.wilson",
        "noah",
        "mia",
        "ethan",
        "alex",
        "harper",
        "liam",
      ][i] +
      "@" +
      domains[i % 8],
    subject: subjects[i],
    status: states["00102003001"[i]],
    time: base - [8, 19, 34, 42, 53, 61, 67, 72, 76, 79, 82][i] * 1000,
  }),
);
const defaults = {
  "Bounced emails": "status:Bounced",
  "Failed deliveries": "status:Failed",
  "Deferred emails": "status:Deferred",
};
function matches(m, q) {
  const parts = q.match(/\(|\)|[^()\s]+/g) || [];
  let i = 0;
  function expr(level = 0) {
    let val;
    while (i < parts.length && parts[i] !== ")") {
      let op = parts[i].toUpperCase();
      if (op === "OR" && level) break;
      if (["AND", "OR"].includes(op)) i++;
      let t = parts[i++] || "",
        v;
      if (t === "(") {
        v = expr();
        i++;
      } else if (op === "OR") {
        i--;
        v = expr(1);
      } else {
        let [f, s] = t.toLowerCase().split(":");
        v = String(
          s === undefined
            ? Object.values(m).join(" ")
            : f === "domain"
              ? m.to.split("@")[1]
              : m[f] || "",
        )
          .toLowerCase()
          .includes(s ?? f);
      }
      val = val === undefined ? v : op === "OR" ? val || v : val && v;
    }
    return val ?? true;
  }
  return expr();
}
function persist(k, d) {
  const [v, set] = useState(
    () => JSON.parse(localStorage.getItem(k) ?? "null") ?? d,
  );
  return [
    v,
    (x) => {
      localStorage.setItem(k, JSON.stringify(x));
      set(x);
    },
  ];
}
function download(file, str) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([str]));
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}
const tones = {
  Delivered: "success",
  Bounced: "warning",
  Deferred: "info",
  Failed: "danger",
};
function Status({ s }) {
  return <StatusIndicator status={tones[s]}>{s}</StatusIndicator>;
}
function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
    const el = ref.current;
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => e.target === ref.current && close()}
    >
      <section>
        <div className="line">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}
function App() {
  const [, draw] = useState(0),
    update = () => draw((x) => x + 1);
  const p = Object.fromEntries(new URLSearchParams(location.search));
  function go(obj, replace = false) {
    let params = new URLSearchParams({ ...p, ...obj });
    for (let k of [...params.keys()]) if (!params.get(k)) params.delete(k);
    history[replace ? "replaceState" : "pushState"](
      {},
      "",
      location.pathname + "?" + params,
    );
    update();
    setMobile(false);
  }
  const [dark, D] = persist("dark", false),
    [dense, H] = persist("compact", false),
    [collapsed, C] = persist("rail", false),
    [cols, K] = persist("columns", Object.keys(fields)),
    [views, V] = persist("views", defaults),
    [audit, A] = persist("audit", []);
  const [mobile, setMobile] = useState(false),
    [modal, M] = useState(""),
    [sel, S] = useState([]),
    [toast, T] = useState(""),
    [target, B] = useState([]),
    [rule, R] = useState("status"),
    [value, L] = useState("Delivered"),
    [op, O] = useState("AND"),
    [find, F] = useState("");
  const timer = useRef();
  function notify(s) {
    T(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => T(""), 2400);
  }
  useEffect(() => {
    window.onpopstate = update;
    window.onkeydown = (e) => {
      if (e.key === "Escape") {
        setMobile(false);
        if (!modal && p.peek) go({ peek: "" });
      }
      if (e.key === "/" && !modal && !/INPUT|SELECT/.test(e.target.tagName)) {
        e.preventDefault();
        document.querySelector("input[type=search]")?.focus();
      }
    };
  }, [location.search, modal]);
  const q = p.q || "",
    hours = Number(p.hours) || 24,
    sort = p.sort || "time",
    asc = !!p.asc;
  const rows = data
    .filter((m) => base - m.time <= (hours * day) / 24 && (!q || matches(m, q)))
    .sort(
      (a, b) =>
        (a[sort] > b[sort] ? 1 : a[sort] < b[sort] ? -1 : 0) * (asc ? 1 : -1),
    );
  const page = Math.min(+p.page || 1, Math.ceil(rows.length / 25) || 1),
    start = (page - 1) * 25,
    list = rows.slice(start, start + 25);
  const m = data.find((x) => x.id === (p.message || p.peek)) || data[2],
    full = !!p.message,
    detail = full || p.peek;
  const inspect = (id) => go({ message: id, peek: "", tab: "", event: "" });
  const filter = (q, view = "", hours = p.hours) => {
    S([]);
    go(
      { q, view, hours, page: "", message: "", peek: "", tab: "", event: "" },
      !view && !full && document.activeElement.type === "search",
    );
  };
  const btn = (title, Icon, fn, cls = "") => (
    <button className={cls} title={title} aria-label={title} onClick={fn}>
      <Icon />
    </button>
  );
  const copy = (str) =>
    btn(
      "Copy " + (str.length > 40 ? "data" : str),
      Copy,
      async () => {
        try {
          await navigator.clipboard.writeText(str);
          notify("Copied to clipboard");
        } catch {
          notify("Clipboard unavailable");
        }
      },
      "plain",
    );
  const action = (name, items = [m]) => {
    B(items);
    M(name);
  };
  const exportRows = (items) =>
    download(
      "email-logs.csv",
      [
        Object.values(fields),
        ...items.map((x) =>
          Object.keys(fields).map((k) => (k === "time" ? iso(x) : x[k])),
        ),
      ]
        .map((x) => x.map(JSON.stringify.bind(null)).join(","))
        .join("\n"),
    );
  const counts = states.map((s) => rows.filter((x) => x.status === s).length);
  const bins = Array.from({ length: 96 }, () => [0, 0, 0, 0]);
  rows.forEach(
    (x) =>
      bins[
        Math.max(
          0,
          95 - Math.floor((((base - x.time) / day) * 96 * 24) / hours),
        )
      ][states.indexOf(x.status)]++,
  );
  const max = Math.max(2, ...bins.map((b) => b.reduce((a, x) => a + x))),
    top = Math.ceil(max / (max > 40 ? 50 : 2)) * (max > 40 ? 50 : 2);
  const clock = (t) => new Date(t).toISOString().slice(11, 19);
  const tab = p.tab || "Overview",
    events = [
      "Queued",
      "Sent",
      m.status,
      "Webhook attempted",
      ...audit
        .filter((x) => x.action === "Replay webhook" && x.ids.includes(m.id))
        .reverse()
        .map(() => "Webhook replayed"),
    ];
  const attempts = events.length - 3;
  const suppressed =
    audit.find((x) => x.emails.includes(m.to) && x.action.includes("suppress"))
      ?.action === "Add suppression";
  const raw = JSON.stringify(
    {
      event: events[p.event ?? 2],
      message_id: m.id,
      from: "hello@acme.io",
      to: m.to,
      subject: m.subject,
      status: m.status,
      timestamp: new Date(
        (p.event ?? 2) < 4
          ? m.time + ((p.event ?? 2) - 2) * 1000
          : audit
              .filter(
                (x) => x.action === "Replay webhook" && x.ids.includes(m.id),
              )
              .reverse()[p.event - 4]?.time || m.time,
      ).toISOString(),
    },
    null,
    2,
  );
  const headers =
    "From: Acme <hello@acme.io>\nTo: " +
    m.to +
    "\nSubject: " +
    m.subject +
    "\nMessage-ID: <" +
    m.id +
    "@acme.io>\nDate: " +
    new Date(m.time).toUTCString() +
    "\nContent-Type: text/html; charset=UTF-8";
  const hooks = (
    <>
      <div className="line">
        <h3>Webhook attempts ({attempts})</h3>
        <button onClick={() => action("Replay webhook")}>
          <RefreshCw />
          Replay
        </button>
      </div>
      {Array.from({ length: attempts }, (_, i) => (
        <p key={i}>
          <code>
            #{i + 1} · {i ? "200 OK · 84ms" : "503 Service unavailable · 312ms"}
          </code>
          {tab === "Webhooks" && (
            <pre>
              {i ? '{"received":true}' : '{"error":"Temporarily unavailable"}'}
            </pre>
          )}
        </p>
      ))}
    </>
  );
  const timeline = (
    <section className="timeline">
      <h2>Event timeline</h2>
      {events.map((e, i) => (
        <button
          key={i}
          className={
            "plain " +
            (p.event == i ? "chosen " : "") +
            (i === 2 ? m.status : "")
          }
          onClick={() => {
            F("");
            go({ event: String(i), tab: "Payload" });
          }}
        >
          <i />
          {e}
          <code>
            {clock(
              i < 4
                ? m.time + (i - 2) * 1000
                : audit
                    .filter(
                      (x) =>
                        x.action === "Replay webhook" && x.ids.includes(m.id),
                    )
                    .reverse()[i - 4].time,
            )}
          </code>
        </button>
      ))}
      <small>All times in UTC</small>
    </section>
  );
  const panel = (
    <section className="details">
      <div className="line">
        <h2>{m.subject}</h2>
        <Status s={m.status} />
      </div>
      <p>From　 hello@acme.io</p>
      <p>
        To　　 {m.to} {copy(m.to)}
      </p>
      <div className="tabs">
        {[
          ...(!full ? ["Timeline"] : []),
          "Overview",
          "Headers",
          "Payload",
          "Webhooks",
        ].map((t) => (
          <button
            className={
              "plain " +
              ((p.tab || (!full ? "Timeline" : "Overview")) === t
                ? "active"
                : "")
            }
            key={t}
            onClick={() => {
              F("");
              go({ tab: t, event: "" });
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {!full && (!p.tab || tab === "Timeline") ? (
        timeline
      ) : tab === "Overview" ? (
        <>
          {m.status !== "Delivered" ? (
            <article>
              <h3>
                <TriangleAlert />{" "}
                {m.status === "Bounced" ? "Bounce reason" : "Delivery issue"}
              </h3>
              <p>
                {
                  {
                    Bounced: "550 5.1.1 — Recipient mailbox unavailable",
                    Failed: "554 5.7.1 — Rejected by recipient policy",
                    Deferred: "451 4.7.1 — Temporary rate limit, retry later",
                  }[m.status]
                }
              </p>
              <p>
                Check the recipient address and server policy before resending.
              </p>
              <code>req_{m.id.slice(4)}</code>
              {copy("req_" + m.id.slice(4))}
              <p>
                <button onClick={() => M("Suppression manager")}>
                  View suppression
                </button>
              </p>
            </article>
          ) : (
            <p>Accepted by the recipient server · 250 OK</p>
          )}
          {hooks}
        </>
      ) : tab === "Webhooks" ? (
        hooks
      ) : (
        <>
          <div className="line">
            <input
              type="search"
              placeholder="Search data"
              value={find}
              onChange={(e) => F(e.target.value)}
            />
            {copy(tab === "Headers" ? headers : raw)}
            {btn("Download data", Download, () =>
              download(
                tab === "Headers" ? "headers.txt" : "payload.json",
                tab === "Headers" ? headers : raw,
              ),
            )}
          </div>
          <pre>
            {(tab === "Headers" ? headers : raw)
              .split("\n")
              .filter((x) => x.toLowerCase().includes(find.toLowerCase()))
              .join("\n") || "No matches"}
          </pre>
        </>
      )}
    </section>
  );
  const nav = (title, Icon, fn, on) => (
    <button
      key={title}
      title={title}
      className={on ? "current" : ""}
      onClick={fn}
    >
      <Icon />
      <span>{title}</span>
    </button>
  );
  return (
    <Theme
      theme={dark ? "dark" : "light"}
      density={dense ? "compact" : "comfortable"}
      className={
        "app " +
        (dark ? "dark " : "") +
        (dense ? "compact " : "") +
        (collapsed ? "rail " : "") +
        (mobile ? "mobile" : "")
      }
    >
      <header>
        {btn("Open menu", Menu, () => setMobile(!mobile), "plain hamburger")}
        <strong>
          <svg viewBox="0 0 32 32" fill="currentColor">
            <path d="M2 22 16 2h5L7 22zm8 0L24 2h6L16 22zm-8 3h28l-6 5H8z" />
          </svg>
          {brand}
        </strong>
        <div className="org">
          <Building2 /> Acme Inc <b>/</b>
          <i />
          Production
        </div>
        <div className="grow" />
        <span className="health">
          <i />
          Operational
        </span>
        {btn("Help", CircleHelp, () => M("Help"), "plain")}
        {btn("Toggle theme", dark ? Sun : Moon, () => D(!dark), "plain")}
        <button className="avatar" onClick={() => M("Preferences")}>
          AM
        </button>
      </header>
      <aside>
        <small>Workspace</small>
        {nav("Email logs", Mail, () => filter("", "", 24), !full && !p.view)}
        {nav("Message inspector", ScanLine, () => inspect(m.id), full)}
        <small>
          Saved views {btn("Save view", Plus, () => M("Save view"), "plain")}
        </small>
        {Object.entries(views).map(([name, v]) =>
          nav(
            name,
            Bookmark,
            () => filter(v.q ?? v, name, v.hours || 24),
            !full && p.view === name,
          ),
        )}
        <div className="grow" />
        {nav("Activity log", Activity, () => M("Activity log"))}
        {nav("Preferences", Settings2, () => M("Preferences"))}
        {nav(
          collapsed ? "Expand sidebar" : "Collapse sidebar",
          collapsed ? PanelLeftOpen : PanelLeftClose,
          () => {
            C(!collapsed);
            setMobile(false);
          },
        )}
      </aside>
      <main>
        <div className="inner">
          {full ? (
            <>
              <button
                className="plain"
                onClick={() => go({ message: "", event: "", tab: "" })}
              >
                <ArrowLeft />
                Email logs
              </button>
              <div className="line title">
                <h1>Message inspector</h1>
                <button onClick={() => M("Suppression manager")}>
                  {suppressed ? "View suppression" : "Suppress address"}
                </button>
                <button
                  className="primary"
                  disabled={suppressed}
                  onClick={() => action("Resend email")}
                >
                  Resend email
                </button>
              </div>
              <p>
                <code>{m.id}</code>
                {copy(m.id)} · {iso(m)}
              </p>
              <div className="inspect">
                {timeline}
                {panel}
              </div>
            </>
          ) : (
            <>
              <div className="line title">
                <h1>{p.view || "Email logs"}</h1>
                {btn("Refresh logs", RefreshCw, () => {
                  update();
                  notify("Logs refreshed");
                })}
                <Button tone="primary" onClick={() => exportRows(rows)}>
                  <Download />
                  Export
                </Button>
              </div>
              <section className="chart">
                <div className="line">
                  <h2>Delivery activity</h2>
                  <label className="select">
                    <CalendarDays />
                    <select
                      aria-label="Time range"
                      value={hours}
                      onChange={(e) => filter(q, "", e.target.value)}
                    >
                      {[24, 12, 6, 1].map((h) => (
                        <option key={h} value={h}>
                          Last {h} hour{h !== 1 ? "s" : ""}
                        </option>
                      ))}
                    </select>
                    <ChevronDown />
                  </label>
                </div>
                <div className="metrics">
                  {["Total emails", ...states].map((s, i) => (
                    <Metric
                      key={s}
                      className={s}
                      label={
                        <>
                          {i > 0 && <i />}
                          {s}
                        </>
                      }
                      value={fmt(i ? counts[i - 1] : rows.length)}
                      detail={
                        i > 0
                          ? (
                              (counts[i - 1] * 100) /
                              (rows.length || 1)
                            ).toFixed(1) + "%"
                          : undefined
                      }
                    />
                  ))}
                </div>
                <div
                  className="plot"
                  role="img"
                  aria-label="Email volume by status over time"
                >
                  {[top, top / 2, 0].map((n) => (
                    <div
                      key={n}
                      className="grid"
                      style={{ bottom: (n / top) * 100 + "%" }}
                    >
                      <code>{n}</code>
                    </div>
                  ))}
                  {bins.map((b, j) => (
                    <div
                      key={j}
                      className="bar"
                      title={
                        clock(base - ((96 - j) * day * hours) / 24 / 96) +
                        " UTC\n" +
                        b.map((n, i) => states[i] + ": " + n).join("\n")
                      }
                    >
                      {b.map((n, i) => (
                        <div
                          key={i}
                          className={states[i]}
                          style={{ height: (n / top) * 100 + "%" }}
                        />
                      ))}
                    </div>
                  ))}
                </div>
                <div className="axis">
                  {Array.from({ length: 9 }, (_, i) => (
                    <code key={i}>
                      {i === 8
                        ? "Now"
                        : clock(base - (8 - i) * hours * 450000).slice(0, 5)}
                    </code>
                  ))}
                </div>
              </section>
              <div className="line tools">
                <label className="search">
                  <Search />
                  <input
                    type="search"
                    aria-label="Search emails"
                    placeholder="Search by recipient, subject, or message ID"
                    value={q}
                    onChange={(e) => filter(e.target.value)}
                  />
                  <kbd>/</kbd>
                </label>
                <button onClick={() => M("Filters")}>
                  <ListFilter />
                  Filters
                </button>
                <button onClick={() => M("Columns")}>
                  <Columns3 />
                  Columns
                </button>
                <button onClick={() => M("Save view")}>
                  <Bookmark />
                  Save view
                </button>
              </div>
              {sel.length > 0 && (
                <div className="line bulk">
                  <b>{sel.length} selected</b>
                  <button onClick={() => action("Add suppression", sel)}>
                    Suppress
                  </button>
                  <button onClick={() => exportRows(sel)}>Export</button>
                  <button onClick={() => action("Retry delivery", sel)}>
                    Retry
                  </button>
                  {btn("Clear selection", X, () => S([]))}
                </div>
              )}
              <div className={"split " + (detail ? "open" : "")}>
                <section className="table">
                  <div className="scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>
                            <input
                              type="checkbox"
                              aria-label="Select page"
                              checked={
                                !!list.length &&
                                list.every((x) => sel.includes(x))
                              }
                              onChange={(e) =>
                                S(
                                  e.target.checked
                                    ? [...new Set([...sel, ...list])]
                                    : sel.filter((x) => !list.includes(x)),
                                )
                              }
                            />
                          </th>
                          {Object.keys(fields)
                            .filter((k) => cols.includes(k))
                            .map((k) => (
                              <th
                                key={k}
                                aria-sort={
                                  sort !== k
                                    ? "none"
                                    : asc
                                      ? "ascending"
                                      : "descending"
                                }
                              >
                                <button
                                  className="plain"
                                  onClick={() =>
                                    go({
                                      sort: k,
                                      asc: sort === k && !asc ? "1" : "",
                                      page: "",
                                    })
                                  }
                                >
                                  {fields[k]}
                                  {sort === k &&
                                    (asc ? <ArrowUp /> : <ArrowDown />)}
                                </button>
                              </th>
                            ))}
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {list.map((x) => {
                          const peek = () =>
                            go({
                              peek: p.peek === x.id ? "" : x.id,
                              tab: "",
                              event: "",
                            });
                          let seconds = Math.round((base - x.time) / 1000);
                          return (
                            <tr
                              key={x.id}
                              aria-selected={sel.includes(x)}
                              className={p.peek === x.id ? "chosen" : ""}
                              onClick={peek}
                              onDoubleClick={() => inspect(x.id)}
                            >
                              <td onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  aria-label={"Select " + x.id}
                                  checked={sel.includes(x)}
                                  onChange={(e) =>
                                    S(
                                      e.target.checked
                                        ? [...sel, x]
                                        : sel.filter((y) => y !== x),
                                    )
                                  }
                                />
                              </td>
                              {Object.keys(fields)
                                .filter((k) => cols.includes(k))
                                .map((k) => (
                                  <td
                                    key={k}
                                    title={k === "time" ? iso(x) : x[k]}
                                  >
                                    {k === "status" ? (
                                      <Status s={x.status} />
                                    ) : k === "id" ? (
                                      <code>{x.id}</code>
                                    ) : k === "time" ? (
                                      <span>
                                        {seconds < 60
                                          ? seconds + "s"
                                          : seconds < 3600
                                            ? Math.floor(seconds / 60) + "m"
                                            : Math.floor(seconds / 3600) +
                                              "h"}{" "}
                                        ago
                                      </span>
                                    ) : (
                                      x[k]
                                    )}
                                  </td>
                                ))}
                              <td>
                                {btn(
                                  "Preview " + x.id,
                                  ChevronRight,
                                  () => {},
                                  "plain",
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {!rows.length && (
                    <center>
                      <p>No emails match these filters.</p>
                      <button onClick={() => filter("", "", 24)}>
                        Clear filters
                      </button>
                    </center>
                  )}
                  <footer className="line">
                    <span>
                      {rows.length ? start + 1 : 0}–{start + list.length} of{" "}
                      {fmt(rows.length)} emails
                    </span>
                    <button
                      aria-label="Previous page"
                      disabled={page <= 1}
                      onClick={() => go({ page: page - 1 })}
                    >
                      <ChevronLeft />
                    </button>
                    <button
                      aria-label="Next page"
                      disabled={start + 25 >= rows.length}
                      onClick={() => go({ page: page + 1 })}
                    >
                      <ChevronRight />
                    </button>
                  </footer>
                </section>
                {detail && (
                  <section className="preview">
                    <div className="line">
                      <code>{m.id}</code>
                      {copy(m.id)}
                      <div className="grow" />
                      <button onClick={() => inspect(m.id)}>
                        Inspect
                        <ExternalLink />
                      </button>
                      {btn("Close preview", X, () => go({ peek: "" }), "plain")}
                    </div>
                    {panel}
                  </section>
                )}
              </div>
            </>
          )}
        </div>
      </main>
      {modal && (
        <Modal title={modal} close={() => M("")}>
          {modal === "Help" ? (
            <>
              <p>
                Select a row to preview it, or double-click to inspect its
                delivery. Press / to search.
              </p>
              <p>Combine terms with AND, OR and parentheses.</p>
              <pre>(status:Bounced OR status:Failed) AND domain:gmail.com</pre>
              <p>
                This sandbox uses sample messages. Actions are simulated on this
                device.
              </p>
            </>
          ) : modal === "Preferences" ? (
            <>
              <p>Ada Martin · Acme Inc</p>
              <label>
                <input
                  type="checkbox"
                  checked={dark}
                  onChange={() => D(!dark)}
                />{" "}
                Dark mode
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={dense}
                  onChange={() => H(!dense)}
                />{" "}
                Compact rows
              </label>
            </>
          ) : modal === "Columns" ? (
            Object.entries(fields).map(([k, f]) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={cols.includes(k)}
                  disabled={cols.length === 1 && cols.includes(k)}
                  onChange={(e) =>
                    K(
                      e.target.checked
                        ? [...cols, k]
                        : cols.filter((v) => v !== k),
                    )
                  }
                />
                {f}
              </label>
            ))
          ) : modal === "Save view" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const name = e.target.elements.view.value.trim();
                if (!name || views[name]) {
                  e.target.elements.view.setCustomValidity(
                    "Choose a unique name",
                  );
                  e.target.reportValidity();
                  return;
                }
                V({ ...views, [name]: { q, hours } });
                filter(q, name, hours);
                M("");
              }}
            >
              <p>
                {q || "All emails"} · Last {hours}h
              </p>
              <input
                name="view"
                onInput={(e) => e.target.setCustomValidity("")}
                required
                maxLength="25"
                placeholder="View name"
                aria-label="View name"
              />
              <button className="primary">Save view</button>
            </form>
          ) : modal === "Filters" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                filter(
                  (q ? "(" + q + ") " + op + " " : "") + rule + ":" + value,
                );
                M("");
              }}
            >
              {q && (
                <>
                  <pre>{q}</pre>
                  <select
                    aria-label="Operator"
                    onChange={(e) => O(e.target.value)}
                    value={op}
                  >
                    <option>AND</option>
                    <option>OR</option>
                  </select>
                </>
              )}
              <select
                aria-label="Field"
                value={rule}
                onChange={(e) => {
                  R(e.target.value);
                  L(e.target.value === "status" ? "Delivered" : "");
                }}
              >
                {["status", "domain", "to", "subject", "id"].map((k) => (
                  <option key={k} value={k}>
                    {fields[k] || "Domain"}
                  </option>
                ))}
              </select>
              {rule === "status" ? (
                <select
                  aria-label="Status"
                  value={value}
                  onChange={(e) => L(e.target.value)}
                >
                  {states.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              ) : (
                <input
                  required
                  aria-label="Value"
                  placeholder="Contains"
                  value={value}
                  onChange={(e) => L(e.target.value)}
                />
              )}
              <button className="primary">Apply filter</button>
              <button
                type="button"
                onClick={() => {
                  filter("");
                  M("");
                }}
              >
                Clear filters
              </button>
            </form>
          ) : modal === "Activity log" ? (
            audit.length ? (
              audit.map((x, i) => (
                <p key={i}>
                  Ada Martin · {x.action}
                  <br />
                  {new Date(x.time).toISOString()}
                  <br />
                  <code>{x.ids.join(", ")}</code>
                </p>
              ))
            ) : (
              <p>No simulated actions yet.</p>
            )
          ) : modal === "Suppression manager" ? (
            <>
              <p>
                {m.to} is {suppressed ? "suppressed" : "active"}.
              </p>
              <button
                onClick={() =>
                  action(suppressed ? "Remove suppression" : "Add suppression")
                }
              >
                {suppressed ? "Remove suppression" : "Suppress address"}
              </button>
            </>
          ) : (
            <>
              <p>
                Simulate this action for {target.map((x) => x.to).join(", ")}?
                No live data will change.
              </p>
              <button
                className="primary"
                onClick={() => {
                  A([
                    {
                      action: modal,
                      time: Date.now(),
                      ids: target.map((x) => x.id),
                      emails: target.map((x) => x.to),
                    },
                    ...audit,
                  ]);
                  S([]);
                  notify("Simulation recorded in activity log");
                  M("");
                }}
              >
                {modal}
              </button>
            </>
          )}
        </Modal>
      )}
      <div role="status">{toast}</div>
    </Theme>
  );
}
createRoot(document.getElementById("root")).render(<App />);
