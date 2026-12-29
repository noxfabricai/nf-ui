import { IdentityPreview } from "../../next/identity-demos.jsx";
import { LifecyclePreview } from "../../next/lifecycle-demos.jsx";
import { ObservabilityPreview } from "./observability.jsx";
import { BillingPreview } from "./billing.jsx";
import { CollectionPreview } from "./collections.jsx";
import { PrimitivePreview } from "./primitives.jsx";
import { Code } from "./code.jsx";
import { playgrounds } from "./playground-data.js";
import { PlaygroundLinks, PlaygroundSections } from "./playground.jsx";
import React, { Fragment, useEffect, useState, useRef, useMemo } from "react";
import {
  Theme,
  PageOutline,
  Metric,
  Button,
  CopyButton,
  StatusIndicator,
  EventTimeline,
  LocaleProvider,
  DataTable,
} from "@noxfabric/ui";
import {
  ArrowUpRight,
  ArrowRight,
  Moon,
  Sun,
  Search,
  Menu,
  X,
  Code2,
  Languages,
  Layers,
  Type,
  Palette,
  PanelTop,
  Ruler,
  SunMoon,
  SwatchBook,
  RefreshCw,
  Trash2,
  Pause,
  Terminal,
  Box,
  Package,
  Gauge,
  PersonStanding,
  Boxes,
  FlaskConical,
  BookOpen,
  Check,
  Copy,
} from "lucide-react";
import benchmarks from "../../../benchmarks/results.json";
import data from "./generated.json";
const { tokens, catalog } = data;
const repo = "https://github.com/noxfabricai/nf-ui";
const sections = [
  [
    "Get started",
    [
      ["Overview", Layers],
      ["Installation", Terminal],
      ["shadcn registry", Boxes],
    ],
  ],
  ["Playgrounds", playgrounds.map(({ title }) => [title, FlaskConical])],
  [
    "Foundations",
    [
      ["Colors", Palette],
      ["Theme modes", SunMoon],
      ["Brand", SwatchBook],
      ["Typography", Type],
      ["Density", PanelTop],
      ["Spacing and focus", Ruler],
      ["Localization", Languages],
    ],
  ],
  [
    "Components",
    catalog.components.filter((c) => !c.category).map((c) => [c.name, Box]),
  ],
  [
    "Forms",
    catalog.components
      .filter((c) => c.category === "Forms")
      .map((c) => [c.name, Box]),
  ],
  [
    "Console primitives",
    catalog.components
      .filter((c) => c.category === "Console")
      .map((c) => [c.name, Box]),
  ],
  [
    "Observability",
    catalog.components
      .filter((c) => c.category === "Observability")
      .map((c) => [c.name, Box]),
  ],
  [
    "Cost and usage",
    catalog.components
      .filter((c) => c.category === "Billing")
      .map((c) => [c.name, Box]),
  ],
  [
    "Identity and governance",
    catalog.components
      .filter((c) => c.category === "Identity")
      .map((c) => [c.name, Box]),
  ],
  [
    "Lifecycle",
    catalog.components
      .filter((c) => c.category === "Lifecycle")
      .map((c) => [c.name, Box]),
  ],
  [
    "Resources",
    [
      ["Templates", BookOpen],
      ["Performance", Gauge],
      ["Bundle size", Package],
      ["Accessibility", PersonStanding],
      ["Agent tools", Code2],
    ],
  ],
];
const id = (s) => s.replaceAll(" ", "-");
const nonColorToken =
  /^--nf-(radius|control(-small)?|row|space|text|font|shadow|focus-)/;
function Mark() {
  return (
    <svg className="art" viewBox="0 0 300 240" aria-hidden="true">
      <defs>
        <pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r=".85" fill="currentColor" opacity=".27" />
        </pattern>
      </defs>
      <rect width="300" height="240" fill="url(#dots)" />
      {[130, 94, 58].map((y, i) => (
        <g
          key={y}
          transform={"translate(150 " + y + ")"}
          stroke="currentColor"
          strokeLinejoin="round"
        >
          <path d="M-103 0 0 52 103 0V10L0 62 -103 10Z" fill="currentColor" />
          <path d="M-103 0 0 -52 103 0 0 52Z" fill="var(--nf-surface)" />
          {i === 2 ? (
            <g transform="matrix(1 .5 -1 .5 0 -52)" fill="currentColor">
              {[0, 1, 2].map((j) => (
                <path
                  key={j}
                  d="M0 0h14l-16 47h-14Z"
                  transform={"translate(" + (40 + j * 19) + " 28)"}
                />
              ))}
            </g>
          ) : null}
          {Array.from({ length: 18 }, (_, k) => (
            <path
              key={k}
              stroke="var(--nf-surface)"
              d={"M" + (-100 + k * 5.5) + " " + (3 + k * 2.77) + "v5"}
            />
          ))}
        </g>
      ))}
    </svg>
  );
}
const brandSamples = [
  {
    name: "Harbor",
    light: ["#f5f8ff", "#ffffff", "#0f1b3d", "#2563eb", "#ffffff"],
    dark: ["#050a1a", "#0b1430", "#e6ecff", "#7aa2ff", "#0b1430"],
  },
  {
    name: "Signal",
    light: ["#fffdf5", "#ffffff", "#2a2100", "#facc15", "#2a2100"],
    dark: ["#0f0c00", "#1a1500", "#fff7d6", "#facc15", "#1a1500"],
    lightAccentInk: "#854d0e",
  },
];
const brandStyle = (brand) =>
  Object.fromEntries([
    ...["light", "dark"].flatMap((mode) =>
      ["paper", "surface", "ink", "accent", "on-accent"].map((input, i) => [
        "--nf-brand-" + mode + "-" + input,
        brand[mode][i],
      ]),
    ),
    ...(brand.lightAccentInk
      ? [["--nf-brand-light-accent-ink", brand.lightAccentInk]]
      : []),
  ]);
function BrandSamples() {
  return brandSamples.map((brand) => (
    <div className="themes" key={brand.name} style={brandStyle(brand)}>
      {["light", "dark"].map((theme) => (
        <Theme key={theme} theme={theme} className="theme-sample">
          <div className="split">
            <strong>{brand.name} billing</strong>
            <StatusIndicator status="warning">Payment due</StatusIndicator>
          </div>
          <Metric label="Usage this month" value="$1,284.60" detail="64%" />
          <div className="actions">
            <Button tone="primary">Pay invoice</Button>
            <Button>View usage</Button>
          </div>
          <small>
            {brand.name} · {theme}
          </small>
        </Theme>
      ))}
    </div>
  ));
}
const brandExample = `:root {
  --nf-brand-light-paper: #f5f8ff;
  --nf-brand-light-surface: #ffffff;
  --nf-brand-light-ink: #0f1b3d;
  --nf-brand-light-accent: #2563eb;
  --nf-brand-light-on-accent: #ffffff;

  --nf-brand-dark-paper: #050a1a;
  --nf-brand-dark-surface: #0b1430;
  --nf-brand-dark-ink: #e6ecff;
  --nf-brand-dark-accent: #7aa2ff;
  --nf-brand-dark-on-accent: #0b1430;
}`;
const bootstrapExample = `<html data-theme="system">
  <head>
    <script nonce="{your request nonce}">
      const saved = localStorage.getItem("theme")
      if (saved === "light" || saved === "dark")
        document.documentElement.dataset.theme = saved
    </script>
  </head>
</html>`;
const fontExample = `import { Geist } from "next/font/google"

const ui = Geist({ subsets: ["latin"], variable: "--nf-brand-font-ui" })

<html className={ui.variable}>`;
function Preview({ name }) {
  const [active, set] = useState(false);
  if (name === "Theme")
    return (
      <div className="themes">
        {["light", "dark"].flatMap((theme) =>
          ["comfortable", "compact"].map((density) => (
            <Theme
              key={theme + density}
              theme={theme}
              density={density}
              className="theme-sample"
            >
              <div className="split">
                <strong>Email API</strong>
                <StatusIndicator status="success">Operational</StatusIndicator>
              </div>
              <Metric label="Delivered today" value="10,511" detail="90.8%" />
              <div className="actions">
                <Button tone="primary">View logs</Button>
                <Button>Edit</Button>
              </div>
              <small>
                {theme} · {density}
              </small>
            </Theme>
          )),
        )}
      </div>
    );
  if (name === "LocaleProvider")
    return (
      <LocaleProvider
        locale="de-DE"
        timeZone="Europe/Berlin"
        messages={{
          CopyButton: { copy: "Kopieren", copied: "Kopiert" },
          Metric: { empty: "Keine Daten" },
        }}
      >
        <div lang="de" className="nf-box nf-stack form-sample">
          <Metric label="Offene Rechnungen" value={null} />
          <EventTimeline
            hidePayload
            events={[
              {
                id: "evt_1",
                correlationId: "INV-2061",
                time: Date.UTC(2026, 0, 31, 23, 30),
                label: "Rechnung gesendet",
                status: "success",
                payload: {},
              },
            ]}
          />
          <div>
            <CopyButton text="INV-2061" />
          </div>
        </div>
      </LocaleProvider>
    );
  if (name === "Metric")
    return (
      <div className="metrics">
        <Metric label="Total emails" value="11,572" />
        <Metric label="Delivered" value="10,511" detail="90.8%" />
        <Metric label="Median latency" isLoading />
        <Metric label="Complaints" value={null} />
      </div>
    );
  if (name === "CopyButton")
    return (
      <>
        <code>msg_01JBDUF8ZJ</code>
        <CopyButton text="msg_01JBDUF8ZJ" label="Copy ID" />
        <CopyButton text="msg_01JBDUF8ZJ" label="Copy message ID" iconOnly />
        <CopyButton
          text="req_7H2KQ9"
          label="Copy request ID"
          size="small"
          icon={<Copy />}
        />
      </>
    );
  if (name === "Button")
    return (
      <div className="button-samples">
        <div>
          <Button
            tone="primary"
            isLoading={active}
            onClick={() => {
              set(true);
              setTimeout(() => set(false), 2000);
            }}
          >
            Save view
          </Button>
          <Button icon={<RefreshCw />}>Refresh</Button>
          <Button tone="danger" icon={<Trash2 />}>
            Delete domain
          </Button>
          <Button icon={<Search />} aria-label="Search domains" />
        </div>
        <div>
          <Button size="small" tone="primary">
            Add domain
          </Button>
          <Button size="small" icon={<Pause />}>
            Pause
          </Button>
          <Button size="small" iconEnd={<ArrowUpRight />}>
            Open logs
          </Button>
          <Button size="small" icon={<X />} aria-label="Dismiss notice" />
        </div>
        <div>
          <Button tone="primary" isLoading>
            Verify domain
          </Button>
          <Button tone="danger" isLoading>
            Remove key
          </Button>
          <Button icon={<RefreshCw />} isLoading>
            Sync records
          </Button>
        </div>
        <div>
          <Button tone="primary" disabled>
            Publish
          </Button>
          <Button disabled>Reset</Button>
          <Button tone="danger" disabled>
            Revoke key
          </Button>
        </div>
      </div>
    );
  return (
    <>
      {["success", "warning", "danger", "info", "neutral"].map((s, i) => (
        <StatusIndicator key={s} status={s}>
          {["Delivered", "Bounced", "Failed", "Deferred", "Queued"][i]}
        </StatusIndicator>
      ))}
      <StatusIndicator status="success" icon={<Check />}>
        Verified
      </StatusIndicator>
      <StatusIndicator status="warning" size="small">
        Expiring
      </StatusIndicator>
      <StatusIndicator status="neutral" size="small" marker="none">
        Draft
      </StatusIndicator>
    </>
  );
}
const localeExample = `import { LocaleProvider } from "@noxfabric/ui"
import type { Messages } from "@noxfabric/ui/messages"

const german: Messages = {
  CopyButton: { copy: "Kopieren", copied: "Kopiert" },
  DataTable: { rangeOf: "{range} von {total}" },
  BulkActionBar: {
    confirmTitle: {
      one: "{action} · {count} Datensatz?",
      other: "{action} · {count} Datensätze?",
    },
  },
}

<LocaleProvider locale="de-DE" timeZone="Europe/Berlin" messages={german}>
  <Console />
</LocaleProvider>`;
const overrideExample = `<EventTimeline events={events} messages={{ empty: "No deliveries yet" }} />`;
const setup =
  "git clone https://github.com/noxfabricai/nf-ui.git\ncd nf-ui\nnpm ci\nnpm run dev:vite";
const example = `import '@noxfabric/ui/styles.css'
import { Theme, StatusIndicator } from '@noxfabric/ui'

export function Health() {
  return (
    <Theme>
      <StatusIndicator status="success">Operational</StatusIndicator>
    </Theme>
  )
}`;
const { "@noxfabric/ui": componentSizes, stylesheets, ...modelSizes } = data.sizes;
const kB = (bytes) => (bytes / 1000).toFixed(1) + " kB";
const sizeRows = (exports) =>
  Object.entries(exports).map(([name, { minified, gzip }]) => ({
    name,
    minified: minified / 1000,
    gzip: gzip / 1000,
  }));
const sizeColumns = (label) => [
  { field: "name", label, width: 220 },
  { field: "gzip", label: "Gzip (kB)", width: 120, format: oneDecimal },
  { field: "minified", label: "Minified (kB)", width: 130, format: oneDecimal },
];
const oneDecimal = {
  type: "number",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
};
const registryConfig = `{
  "registries": {
    "@nf-ui": "https://noxfabricai.github.io/nf-ui/r/{name}.json"
  }
}`;
const registryExample = `import "@/components/nf-ui/styles.css"
import { Theme } from "@/components/nf-ui/primitives"
import { DataTable } from "@/components/nf-ui/table"`;
const registryMcp = `{
  "mcpServers": {
    "shadcn": {
      "command": "npx",
      "args": ["shadcn@latest", "mcp"]
    }
  }
}`;
export function Page() {
  const [systemDark, setSystemDark] = useState(false),
    [overrideDark, setOverrideDark] = useState(null),
    [dense, H] = useState(false),
    [q, Q] = useState(""),
    [active, A] = useState("Overview"),
    [open, O] = useState(false);
  const dark = overrideDark ?? systemDark;
  const search = useRef(null);
  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll("main > section[id]"));
    const passed = new Set();
    let observer;
    function observeHeadings() {
      observer?.disconnect();
      passed.clear();
      const start = 68;
      const end = Math.max(0, window.innerHeight - 120);
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting || entry.boundingClientRect.top < start)
              passed.add(entry.target);
            else passed.delete(entry.target);
          }
          A(
            [...nodes].reverse().find((node) => passed.has(node))?.id ||
              "Overview",
          );
        },
        { rootMargin: `-${start}px 0px -${end}px 0px` },
      );
      nodes.forEach((node) => observer.observe(node));
    }
    observeHeadings();
    window.addEventListener("resize", observeHeadings);
    const key = (e) => {
      if (e.key === "Escape") {
        Q("");
        O(false);
        search.current.blur();
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        O(true);
        search.current.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", observeHeadings);
      window.removeEventListener("keydown", key);
    };
  }, []);
  const outline = useMemo(() => {
    const group =
      sections.find(([, links]) =>
        links.some(([name]) => id(name) === active),
      ) ?? sections[0];
    return group[1].flatMap(([name]) => {
      const anchor = id(name);
      return [
        { id: anchor, label: name, depth: 0 },
        ...(anchor === active && catalog.components.some((c) => c.name === name)
          ? [
              { id: anchor + "-usage", label: "Usage", depth: 1 },
              { id: anchor + "-props", label: "Props", depth: 1 },
            ]
          : []),
      ];
    });
  }, [active]);
  return (
    <Theme
      className="site"
      theme={overrideDark === null ? "system" : dark ? "dark" : "light"}
      density={dense ? "compact" : "comfortable"}
    >
      <header>
        <div className="head">
          <button
            className="mobile"
            aria-label="Toggle navigation"
            aria-expanded={open}
            onClick={() => O(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
          <a href="./" className="logo" aria-label="NF-UI home">
            <svg viewBox="0 0 36 28" fill="currentColor">
              {[0, 10, 20].map((n) => (
                <path
                  key={n}
                  transform={"translate(" + n + " 0)"}
                  d="M10 2h6L6 26H0Z"
                />
              ))}
            </svg>
            nf-ui
          </a>
          <code>v{catalog.version}</code>
          <label>
            <Search />
            <input
              ref={search}
              type="search"
              placeholder="Search docs"
              aria-label="Search documentation"
              value={q}
              onFocus={() => O(true)}
              onChange={(e) => Q(e.target.value)}
            />
            <kbd>⌘ K</kbd>
          </label>
          <a href={repo} className="github">
            GitHub <ArrowUpRight />
          </a>
          <button
            title={
              overrideDark === null
                ? "Override system theme"
                : "Use system theme"
            }
            aria-label="Toggle theme"
            onClick={() =>
              setOverrideDark(overrideDark === null ? !dark : null)
            }
          >
            {dark ? <Sun /> : <Moon />}
          </button>
        </div>
      </header>
      <div className="layout">
        <nav className={open ? "toc open" : "toc"} aria-label="Documentation">
          {sections.map(([group, items]) => {
            const results = items.filter(([name]) =>
              (
                name +
                " " +
                group +
                " " +
                (catalog.components.find((c) => c.name === name)?.useWhen || "")
              )
                .toLowerCase()
                .includes(q.toLowerCase()),
            );
            return results.length ? (
              <div key={group}>
                <b>{group}</b>
                {results.map(([name, Icon]) => (
                  <a
                    key={name}
                    href={"#" + id(name)}
                    aria-current={active === id(name) ? "location" : undefined}
                    onClick={() => {
                      O(false);
                      Q("");
                    }}
                  >
                    {[
                      "Components",
                      "Forms",
                      "Console primitives",
                      "Observability",
                      "Cost and usage",
                      "Lifecycle",
                      "Identity and governance",
                    ].includes(group) ? null : (
                      <Icon />
                    )}
                    {name}
                  </a>
                ))}
              </div>
            ) : null;
          })}
          <p className="empty">No matches</p>
        </nav>
        <main>
          <section id="Overview">
            <div className="hero">
              <div>
                <small>NOXFABRIC / UI</small>
                <h1>Component reference</h1>
                <p>
                  React components and design tokens for cloud consoles,
                  developer tools, and operational dashboards.
                </p>
                <div className="actions">
                  <a
                    className="nf-button"
                    data-tone="primary"
                    href="#Installation"
                  >
                    Get started <ArrowRight />
                  </a>
                  <a className="nf-button" href="./console/">
                    Open console <ArrowUpRight />
                  </a>
                </div>
              </div>
              <Mark />
            </div>
            <h2>Playgrounds</h2>
            <p>Try these components with your own data, then copy the code.</p>
            <PlaygroundLinks />
            <div className="split">
              <h2>Component preview</h2>
              <button
                className="switch"
                aria-pressed={dense}
                onClick={() => H(!dense)}
              >
                <span />
                Compact
              </button>
            </div>
            <div className="sample">
              <div className="surface">
                <div className="split">
                  <h3>Delivery activity</h3>
                  <StatusIndicator status="success">
                    Operational
                  </StatusIndicator>
                </div>
                <div className="metrics">
                  <Metric label="Total emails" value="11,572" />
                  <Metric label="Delivered" value="10,511" detail="90.8%" />
                  <Metric label="Bounced" value="520" detail="4.5%" />
                </div>
                <div className="split">
                  <code>msg_01JBDUF8ZJ</code>
                  <CopyButton text="msg_01JBDUF8ZJ" label="Copy ID" />
                </div>
              </div>
            </div>
          </section>
          <section id="Installation">
            <small>GET STARTED</small>
            <h2>Installation</h2>
            <p>
              Use Node.js 24 and npm 11. Run the Vite console from the
              repository, or replace the last command with{" "}
              <code>npm run dev:next</code> for both Next.js routers.
            </p>
            <Code text={setup} />
            <h3>Install from npm</h3>
            <p>
              Run this command in the folder of a React app. It installs the
              package with npm, pnpm, Yarn or Bun, and prints the next steps.
            </p>
            <Code text="npx @noxfabric/cli init" />
            <p>To install only the package, use your package manager.</p>
            <Code text="npm install @noxfabric/ui" />
            <h3>Inspect components from the terminal</h3>
            <Code text="npx --package=@noxfabric/cli noxfabric show ResourceWizard --json" />
            <p>
              Install <code>@noxfabric/ui-sdk</code> to query the offline
              catalog from TypeScript or JavaScript.
            </p>
            <h3>Test a local package</h3>
            <p>
              From the workspace root, build and pack the library. Install the
              resulting tarball in your React project using its local path.
            </p>
            <Code text={"npm run build:ui\nnpm pack -w @noxfabric/ui"} />
            <p>
              Import styles once in your Vite entry, App Router root layout or
              Pages Router custom App. Keep event handlers in client modules.
            </p>
            <Code text={example} />
          </section>
          <section id="shadcn-registry">
            <small>GET STARTED</small>
            <h2>shadcn registry</h2>
            <p>
              Copy the source of one component into your app with the shadcn CLI,
              without installing the package. The registry has every component of
              this version, and each item brings the files it needs. The copies
              are yours to change, so later releases do not update them.
            </p>
            <p>
              Your app needs a <code>components.json</code> file, which{" "}
              <code>npx shadcn@latest init</code> creates. Add the registry to
              it:
            </p>
            <Code text={registryConfig} />
            <Code text="npx shadcn@latest add @nf-ui/data-table" />
            <p>
              Import the stylesheet once and wrap your console in Theme. The
              files are in <code>components/nf-ui</code>.
            </p>
            <Code text={registryExample} />
            <p>
              Item names are the component names in lower case with dashes, such
              as <code>trace-waterfall</code>. Run{" "}
              <code>npx shadcn@latest list @nf-ui</code> to see all of them. The
              theme variables also have Tailwind names, such as{" "}
              <code>bg-nf-surface</code> and <code>text-nf-ink</code>, for
              elements inside Theme.
            </p>
            <h3>Use it from a coding agent</h3>
            <p>
              The shadcn MCP server reads the registries in{" "}
              <code>components.json</code>. Add the server to the MCP settings of
              your editor, then ask for a component by name.
            </p>
            <Code text={registryMcp} />
          </section>
          <PlaygroundSections />
          <section id="Colors">
            <small>FOUNDATIONS</small>
            <h2>Colors</h2>
            <p>
              Neutral surfaces keep delivery states distinct. Toggle the theme
              to inspect each value. Override these variables on your Theme
              element.
            </p>
            <div className="colors">
              {Object.entries(tokens[dark ? "dark" : "light"])
                .filter(([k]) => !nonColorToken.test(k))
                .map(([k, v]) => (
                  <div key={k}>
                    <div style={{ background: "var(" + k + ")" }} />
                    <code>{k}</code>
                    <p>{v}</p>
                  </div>
                ))}
            </div>
          </section>
          <section id="Theme-modes">
            <small>FOUNDATIONS</small>
            <h2>Theme modes</h2>
            <p>
              Theme is light by default. Use <code>theme="system"</code> to
              follow the device, or <code>theme="inherit"</code> to follow the
              nearest ancestor whose <code>data-theme</code> is light, dark or
              system. That can be another Theme or your html element. Both modes
              are plain CSS, so the first paint is right before any script runs.
            </p>
            <Code
              text={`<html data-theme="dark">

<Theme theme="inherit">
  Dark, from html
  <Theme theme="light">
    Light
    <Theme theme="inherit">Light, from the nearest Theme</Theme>
  </Theme>
</Theme>`}
            />
            <h3>Apply a saved preference before paint</h3>
            <p>
              Theme never injects a script. If your app stores a preference, set{" "}
              <code>data-theme</code> on html from the inline script you already
              allow in your content security policy, and use{" "}
              <code>theme="inherit"</code> below it. In Next.js, add{" "}
              <code>suppressHydrationWarning</code> to html, because the script
              changes the attribute before React starts.
            </p>
            <Code text={bootstrapExample} />
          </section>
          <section id="Brand">
            <small>FOUNDATIONS</small>
            <h2>Brand</h2>
            <p>
              Set brand inputs on any ancestor and every Theme below picks them
              up. Without them, the default palette stays as it is. Every color
              and shadow token has a light and a dark input, named{" "}
              <code>--nf-brand-light-*</code> and <code>--nf-brand-dark-*</code>
              .
            </p>
            <div className="preview brand-samples">
              <BrandSamples />
            </div>
            <Code text={brandExample} />
            <h3>Precedence</h3>
            <p>
              A token set on a Theme wins, then the brand input, then a derived
              color, then the default. When a brand sets both ink and surface,
              nf-ui derives sub, line, edge, quiet and tint from them. A token
              set on a Theme applies to that Theme only, while brand inputs also
              reach nested Themes.
            </p>
            <h3>Contrast overrides</h3>
            <p>
              Links, selection marks and native controls use{" "}
              <code>accent-ink</code>, which follows the accent. Give a pale
              accent, such as yellow on white, a darker{" "}
              <code>--nf-brand-light-accent-ink</code>. You can also set sub,
              control-edge, focus, danger-fill and on-danger directly. nf-ui
              tests its defaults and the two brands above. Other palettes need
              their own checks.
            </p>
            <p>
              The CLI turns a JSON file of colors into this CSS and reports the
              contrast of common token pairs.
            </p>
            <Code text="npx --package=@noxfabric/cli noxfabric theme brand.json > brand.css" />
          </section>
          <section id="Typography">
            <small>FOUNDATIONS</small>
            <h2>Typography</h2>
            <p>
              Instrument Sans for the interface and Commit Mono for code and
              identifiers. These docs self-host both fonts. The package uses
              system fallbacks unless you load your own fonts.
            </p>
            <p>
              Set <code>--nf-brand-font-ui</code>,{" "}
              <code>--nf-brand-font-heading</code> or{" "}
              <code>--nf-brand-font-mono</code> on an ancestor to use another
              font. Generated names work too, and system fallbacks are added for
              you.
            </p>
            <Code text={fontExample} />
            {Object.entries(tokens.typography.sizes).map(([k, v], i) => (
              <div className="spec" key={k}>
                <code>
                  {k} · {v}px
                </code>
                <span style={{ fontSize: v, fontWeight: i < 2 ? 600 : 500 }}>
                  {
                    [
                      "Resource overview",
                      "10,511",
                      "Delivery activity",
                      "Save view",
                      "Delivered",
                    ][i]
                  }
                </span>
              </div>
            ))}
            <div className="spec">
              <code>code · 13px</code>
              <code>msg_01JBDUF8ZJ</code>
            </div>
          </section>
          <section id="Density">
            <small>FOUNDATIONS</small>
            <h2>Density</h2>
            <p>
              Comfortable uses 40px rows and 32px controls. Compact uses 32px
              rows and 28px controls. Touch buttons retain a 44px minimum
              height. Both use a 6px corner radius.
            </p>
            <Button onClick={() => H(!dense)}>
              Switch to {dense ? "comfortable" : "compact"}
            </Button>
          </section>
          <section id="Spacing-and-focus">
            <small>FOUNDATIONS</small>
            <h2>Spacing and focus</h2>
            <p>
              Use the shared scale for gaps and padding, and the two shadows for
              raised and overlaid surfaces. The focus ring has its own color, so
              changing the accent never hides it.
            </p>
            {Object.entries(tokens[dark ? "dark" : "light"])
              .filter(([k]) =>
                /^--nf-(space|text|radius|font|shadow|focus)/.test(k),
              )
              .map(([k, v]) => (
                <div className="spec" key={k}>
                  <code>{k}</code>
                  <code>{v}</code>
                </div>
              ))}
            <h3>Contrast</h3>
            <p>
              In the default themes, the focus ring and the edges of text inputs
              and selects reach at least 3:1 against the surface next to them,
              and button and status text reaches 4.5:1. WCAG exempts disabled
              controls from these minimums. nf-ui still keeps disabled button
              text at 4.5:1, while disabled borders stay faint. Check the
              contrast again when you override colors.
            </p>
          </section>
          <section id="Localization">
            <small>FOUNDATIONS</small>
            <h2>Localization</h2>
            <p>
              Library text is English by default. Wrap your console in{" "}
              <a href="#LocaleProvider">LocaleProvider</a> to translate it and
              to format numbers and dates. Any message you leave out stays in
              English.
            </p>
            <Code text={localeExample} />
            <h3>Messages</h3>
            <p>
              Messages are plain strings with placeholders such as{" "}
              <code>{"{count}"}</code>, so they can come from a JSON file or a
              server component. A counted message has one form for each plural
              category of the language. Import <code>messages</code> from{" "}
              <code>@noxfabric/ui/messages</code> to read the English text and
              keys of all {catalog.localization.components.length} components
              that have text.
            </p>
            <p>
              To change the text of a single component, pass its{" "}
              <code>messages</code> prop. It wins over the provider.
            </p>
            <Code text={overrideExample} />
            <h3>Dates and time zones</h3>
            <p>
              Timestamps show UTC until you set{" "}
              <code>timeZone</code>. After that, they show local time and keep
              the exact UTC time in the title. Dates without a time stay on
              their day. Audit filters, URLs, exports and callback values always
              use UTC.
            </p>
            <p>
              nf-ui does not read the language or time zone of the browser. Pass
              the same values on the server and the client, and both render the
              same text.
            </p>
          </section>
          {catalog.components.map((c) => (
            <section id={c.name} key={c.name}>
              <small>
                {(c.category || "Components").toUpperCase()} /{" "}
                {c.boundary.toUpperCase()}
              </small>
              <h2>{c.name}</h2>
              <p>
                {c.useWhen} {c.description}
              </p>
              <p>
                Adds {kB(componentSizes[c.name].gzip)} with gzip.{" "}
                <a href="#Bundle-size">How sizes are measured</a>
              </p>
              <div id={c.name + "-usage"} className="usage-reference">
                <div className="preview">
                  {["Forms", "Console"].includes(c.category) ||
                  c.name === "LinkButton" ? (
                    <PrimitivePreview name={c.name} />
                  ) : c.category === "Identity" ? (
                    <IdentityPreview name={c.name} />
                  ) : c.category === "Lifecycle" ? (
                    <LifecyclePreview name={c.name} />
                  ) : c.category === "Observability" ? (
                    <ObservabilityPreview name={c.name} />
                  ) : c.category === "Billing" ? (
                    <BillingPreview name={c.name} />
                  ) : c.name === "PageOutline" ? (
                    <IdentityPreview name={c.name} />
                  ) : c.name === "LocaleProvider" ? (
                    <Preview name={c.name} />
                  ) : c.file ? (
                    <CollectionPreview name={c.name} />
                  ) : (
                    <Preview name={c.name} />
                  )}
                </div>
                <Code
                  text={
                    (c.file && c.boundary === "client"
                      ? '"use client"\n\n'
                      : "") +
                    "import { " +
                    c.name +
                    ' } from "@noxfabric/ui"\n\n' +
                    c.example
                  }
                />
                {c.name === "FilterBuilder" && (
                  <>
                    <h3>Query helpers</h3>
                    <p>
                      Use the same parsed tree in a client or server module. URL
                      helpers accept a CollectionView and encode the query,
                      visible columns, sort, page and range in a versioned
                      search string.
                    </p>
                    <Code
                      text={`import { parseFilter, matchFilter } from "@noxfabric/ui/models"

const fields = {region: "text", count: "number"} as const
const query = parseFilter("region:East AND count>=10", fields)
const matches = matchFilter(query, {region: "East", count: 12}, fields)`}
                    />
                  </>
                )}
              </div>
              <div id={c.name + "-props"} className="props-reference">
                <h3>Props</h3>
                {Object.entries(c.props).map(([k, v]) => (
                  <div key={k} className="spec">
                    <code>
                      {k}
                      {c.required.includes(k) ? "" : "?"}
                    </code>
                    <code>{Array.isArray(v) ? v.join(" | ") : v}</code>
                  </div>
                ))}
                {c.name === "StatusIndicator" && (
                  <p>Required children provide the status label.</p>
                )}
                <p>
                  {c.styling ? (
                    <>
                      The root accepts <code>className</code>,{" "}
                      <code>style</code>, <code>id</code>, <code>testId</code>,
                      ARIA attributes and data attributes. For CSS, select{" "}
                      {c.styling.parts.map((part, i) => (
                        <Fragment key={part}>
                          {i > 0 && ", "}
                          <code>{`[data-nf-part="${part}"]`}</code>
                        </Fragment>
                      ))}
                      .{" "}
                    </>
                  ) : (
                    catalog.root.exceptions[c.name] + " It has no root element. "
                  )}
                  <a
                    href={
                      repo +
                      "/blob/main/packages/ui/src/" +
                      (c.file ||
                        (c.name === "CopyButton"
                          ? "copy-button"
                          : "primitives")) +
                      ".tsx"
                    }
                  >
                    View {c.propsType} ↗
                  </a>
                </p>
              </div>
            </section>
          ))}
          <section id="Templates">
            <small>RESOURCES</small>
            <h2>Templates</h2>
            <p>
              Start from the{" "}
              <a href="./starter/">Vite React starter</a>: theme and density
              controls over a server-paged resource list that keeps its data
              host-controlled behind a typed adapter. The{" "}
              <a
                href={
                  repo + "/tree/main/templates/nextjs-app-router-starter#readme"
                }
              >
                Next.js App Router starter
              </a>{" "}
              renders the list on the server, with a saved theme and a server
              action.{" "}
              <a href="https://stackblitz.com/github/noxfabricai/nf-ui/tree/main/templates/nextjs-app-router-starter">
                Preview it in StackBlitz
              </a>
              . Complete screens show more: the{" "}
              <a href="./templates/cloud-console-dashboard/">
                cloud console dashboard
              </a>
              , the{" "}
              <a href="./templates/collection-explorer/">Collection Explorer</a>
              , the{" "}
              <a href="./templates/message-inspector/">Message Inspector</a>, the{" "}
              <a href="./templates/observability-workspace/">
                observability workspace
              </a>
              , the{" "}
              <a href="./templates/deployment-console/">
                deployment and rollback console
              </a>
              , the{" "}
              <a href="./templates/topology-explorer/">topology explorer</a>, the{" "}
              <a href="./templates/provisioning-wizard/">provisioning wizard</a>
              , the{" "}
              <a href="./templates/identity-access-console/">
                identity and access console
              </a>{" "}
              and the{" "}
              <a href="./templates/billing-usage-portal/">
                billing and usage portal
              </a>
              .
              Each has steps for Vite and Next.js. Run the{" "}
              <a href="./console/">Vite email console</a> or explore the{" "}
              <a href={repo + "/tree/main/apps/next"}>Next.js examples</a>.
              More templates are planned in the{" "}
              <a href={repo + "/milestone/7"}>developer templates milestone</a>.
            </p>
            <a
              className="spec"
              href={repo + "/tree/main/templates/vite-react-starter"}
            >
              <code>vite-react-starter</code>
              <ArrowUpRight />
            </a>
            <a
              className="spec"
              href={repo + "/tree/main/templates/nextjs-app-router-starter"}
            >
              <code>nextjs-app-router-starter</code>
              <ArrowUpRight />
            </a>
            {[
              "cloud-console-dashboard",
              "collection-explorer",
              "message-inspector",
              "observability-workspace",
              "deployment-console",
              "topology-explorer",
              "provisioning-wizard",
              "identity-access-console",
              "billing-usage-portal",
            ].map((name) => (
              <a
                className="spec"
                key={name}
                href={repo + "/tree/main/templates/" + name}
              >
                <code>{name}</code>
                <ArrowUpRight />
              </a>
            ))}
          </section>
          <section id="Performance">
            <small>RESOURCES</small>
            <h2>Performance</h2>
            <p>
              Render and interaction times for the components that show a lot of
              data. Each number is the median of {benchmarks.runs} runs, from the
              start of the work to the end of the layout. Painting is not
              included.
            </p>
            <DataTable
              label="Benchmark results"
              mode="unpaged"
              rowKey="id"
              rows={benchmarks.results.map((result) => ({
                ...result,
                id: result.component + " " + result.size,
              }))}
              columns={[
                { field: "component", label: "Component", width: 130 },
                { field: "size", label: "Data", width: 190 },
                {
                  field: "renderMs",
                  label: "Render (ms)",
                  width: 110,
                  format: oneDecimal,
                },
                { field: "interaction", label: "Interaction", width: 170 },
                {
                  field: "interactionMs",
                  label: "Time (ms)",
                  width: 100,
                  format: oneDecimal,
                },
              ]}
            />
            <p>
              Measured on {benchmarks.measured} with React{" "}
              {benchmarks.environment.react} and Chromium {benchmarks.environment.chromium} on{" "}
              {benchmarks.environment.cpu}. Compare numbers only when they come
              from the same computer. To run the benchmarks on yours, clone the
              repository and use these commands.
            </p>
            <Code
              text={
                "npm ci\nnpx playwright install chromium --only-shell\nnpm run bench"
              }
            />
            <h3>Limits</h3>
            <p>
              LiveLogViewer renders all records up to 500. From there it renders
              the ones in and near the visible area, so a log can hold 10,000
              records. TraceWaterfall, ResourceTree and a DataTable without
              pages render every row, so their time grows with the data. Use
              pages or virtual scrolling for long tables. JSONInspector stops at
              5,000 values. DiffViewer asks for a smaller section when the part
              between the first and the last change has more than about 2,000
              lines on both sides.
            </p>
          </section>
          <section id="Bundle-size">
            <small>RESOURCES</small>
            <h2>Bundle size</h2>
            <p>
              What one import adds to an app: the component and everything it
              uses, bundled and minified. React and yaml are not included.
              Components share code, so several together add less than the sum.
              Importing one from the main entry leaves out the others.
            </p>
            <DataTable
              label="Component sizes"
              mode="unpaged"
              rowKey="name"
              rows={sizeRows(componentSizes)}
              columns={sizeColumns("Component")}
            />
            <p>
              An app also loads the stylesheet once. It covers every component
              and is {kB(stylesheets["styles.css"].gzip)} with gzip, or{" "}
              {kB(stylesheets["styles.css"].minified)} minified.
            </p>
            <h3>Helpers</h3>
            <DataTable
              label="Helper sizes"
              mode="unpaged"
              rowKey="name"
              rows={Object.entries(modelSizes).flatMap(([entry, exports]) =>
                sizeRows(exports).map((row) => ({ ...row, entry })),
              )}
              columns={[
                ...sizeColumns("Export"),
                { field: "entry", label: "Import from", width: 220 },
              ]}
            />
            <p>
              Measured for version {catalog.version} when these docs were built.
              CI fails when an export grows past its{" "}
              <a href={repo + "/blob/main/packages/bundle-budgets.json"}>
                budget ↗
              </a>
              .
            </p>
          </section>
          <section id="Accessibility">
            <small>RESOURCES</small>
            <h2>Accessibility</h2>
            <p>
              nf-ui does not claim a WCAG conformance level. CI checks every
              component on this page against the automated WCAG 2.2 rules for
              levels A and AA, in both themes and densities. It also checks
              that Tab reaches every control and shows the focus.
            </p>
            <p>
              Automated rules find only some problems, so the interactive
              components were also checked with Orca and Firefox. Other screen
              readers were not checked.
            </p>
            <a href={repo + "/blob/main/docs/accessibility.md"}>
              What was tested, and the known gaps ↗
            </a>
          </section>
          <section id="Agent-tools">
            <small>RESOURCES</small>
            <h2>Agent tools</h2>
            <p>
              Use the catalog to discover components and their rendering
              boundaries. Check the declarations in the full reference before
              generating code. There are {catalog.components.length} components
              in this version.
            </p>
            {[
              "components.json",
              "tokens.json",
              "llms.txt",
              "llms-full.txt",
            ].map((f) => (
              <a className="spec" key={f} href={"./" + f}>
                <code>{f}</code>
                <ArrowUpRight />
              </a>
            ))}
            <p>
              <a href={repo + "/blob/main/AGENTS.md"}>
                Contributor instructions ↗
              </a>
            </p>
          </section>
        </main>
        <PageOutline items={outline} />
      </div>
    </Theme>
  );
}
