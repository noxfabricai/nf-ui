import { IdentityPreview } from "../../next/identity-demos.jsx";
import { LifecyclePreview } from "../../next/lifecycle-demos.jsx";
import { ObservabilityPreview } from "./observability.jsx";
import { CollectionPreview } from "./collections.jsx";
import React, { useEffect, useState, useRef, useMemo } from "react";
import {
  Theme,
  PageOutline,
  Metric,
  Button,
  CopyButton,
  StatusIndicator,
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
  Layers,
  Type,
  Palette,
  PanelTop,
  Terminal,
  Box,
  BookOpen,
  Check,
  Copy,
} from "lucide-react";
import data from "./generated.json";
const { tokens, catalog } = data;
const systemThemeCss =
  "@media (prefers-color-scheme: dark) { .site[data-follow-system] { color-scheme: dark; " +
  Object.entries(tokens.dark)
    .map(([key, value]) => key + ":" + value + ";")
    .join("") +
  " } }";
const repo = "https://github.com/noxfabricai/nf-ui";
const sections = [
  [
    "Get started",
    [
      ["Overview", Layers],
      ["Installation", Terminal],
    ],
  ],
  [
    "Foundations",
    [
      ["Colors", Palette],
      ["Typography", Type],
      ["Density", PanelTop],
    ],
  ],
  [
    "Components",
    catalog.components.filter((c) => !c.category).map((c) => [c.name, Box]),
  ],
  [
    "Observability",
    catalog.components
      .filter((c) => c.category === "Observability")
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
      ["Agent tools", Code2],
    ],
  ],
];
const id = (s) => s.replaceAll(" ", "-");
const snippets = {
  Theme:
    "The wrapper scopes CSS variables and color scheme. Nest it to preview a different theme inside a page.",
  Button:
    'Defaults to a native button. Set type="submit" for forms. Loading disables the control. Give icon buttons an accessible name.',
  CopyButton:
    "Requires a secure browser context. Success or failure is announced in the button. Supply a descriptive label and non-sensitive text.",
  Metric:
    "Format values before rendering. Pass the same formatted string on server and client to avoid a hydration mismatch.",
  StatusIndicator:
    "Always include a visible state label so the dot is never the only way to identify a status.",
};
function Code({ text }) {
  const [state, set] = useState("");
  return (
    <div className="code">
      <pre>{text}</pre>
      <button
        aria-label="Copy snippet"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            set("Copied");
          } catch {
            set("Select text to copy");
          }
          setTimeout(() => set(""), 2500);
        }}
      >
        {state === "Copied" ? <Check /> : <Copy />}
        <span aria-live="polite">{state}</span>
      </button>
    </div>
  );
}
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
function Preview({ name }) {
  const [active, set] = useState(false);
  if (name === "Theme")
    return (
      <Theme
        theme="dark"
        density="compact"
        style={{ padding: 18, borderRadius: 6 }}
      >
        Console
      </Theme>
    );
  if (name === "Metric")
    return <Metric label="Delivered" value="10,511" detail="90.8%" />;
  if (name === "CopyButton")
    return <CopyButton text="msg_123" label="Copy ID" />;
  if (name === "Button")
    return (
      <>
        <Button tone="primary" onClick={() => set(!active)}>
          {active ? "View saved" : "Save view"}
        </Button>
        <Button onClick={() => set(false)}>Reset</Button>
        <Button disabled>Disabled</Button>
      </>
    );
  return (
    <>
      {["success", "warning", "danger", "info", "neutral"].map((s, i) => (
        <StatusIndicator key={s} status={s}>
          {["Delivered", "Bounced", "Failed", "Deferred", "Queued"][i]}
        </StatusIndicator>
      ))}
    </>
  );
}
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
      data-follow-system={overrideDark === null ? "" : undefined}
      theme={dark ? "dark" : "light"}
      density={dense ? "compact" : "comfortable"}
    >
      <style>{systemThemeCss}</style>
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
          <a href="#Overview" className="logo">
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
                (snippets[name] ||
                  catalog.components.find((c) => c.name === name)?.useWhen ||
                  "")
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
                      "Observability",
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
                <h1>Design system</h1>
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
            <Code text="npm install @noxfabric/ui" />
            <p>
              Use foreground scripts to display the NF-UI banner during an
              interactive install.
            </p>
            <Code text="npm install @noxfabric/ui --foreground-scripts" />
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
                .filter(
                  ([k]) =>
                    !["--nf-radius", "--nf-control", "--nf-row"].includes(k),
                )
                .map(([k, v]) => (
                  <div key={k}>
                    <div style={{ background: "var(" + k + ")" }} />
                    <code>{k}</code>
                    <p>{v}</p>
                  </div>
                ))}
            </div>
          </section>
          <section id="Typography">
            <small>FOUNDATIONS</small>
            <h2>Typography</h2>
            <p>
              Instrument Sans for the interface and Commit Mono for code and
              identifiers. These docs self-host both fonts. The package uses
              system fallbacks unless you load your own fonts.
            </p>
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
          {catalog.components.map((c) => (
            <section id={c.name} key={c.name}>
              <small>
                {(c.category || "Components").toUpperCase()} /{" "}
                {c.boundary.toUpperCase()}
              </small>
              <h2>{c.name}</h2>
              <p>
                {c.useWhen} {c.description || snippets[c.name]}
              </p>
              <div id={c.name + "-usage"} className="usage-reference">
                <div className="preview">
                  {c.category === "Identity" ? (
                    <IdentityPreview name={c.name} />
                  ) : c.category === "Lifecycle" ? (
                    <LifecyclePreview name={c.name} />
                  ) : c.category === "Observability" ? (
                    <ObservabilityPreview name={c.name} />
                  ) : c.name === "PageOutline" ? (
                    <IdentityPreview name={c.name} />
                  ) : c.file ? (
                    <CollectionPreview name={c.name} />
                  ) : (
                    <Preview name={c.name} />
                  )}
                </div>
                <Code
                  text={
                    (c.file ? '"use client"\n\n' : "") +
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
                  {!c.file &&
                    "Supports testId and applicable native attributes. "}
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
              Run the <a href="./console/">Vite email console</a> or explore the{" "}
              <a href={repo + "/tree/main/apps/next"}>Next.js examples</a>.
              Standalone templates are planned in the{" "}
              <a href={repo + "/milestone/7"}>developer templates milestone</a>.
            </p>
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
