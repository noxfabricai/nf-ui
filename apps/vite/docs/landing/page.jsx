import React, { Suspense, useEffect, useMemo, useState } from "react";
import { CopyButton, Theme } from "@noxfabric/ui";
import { ArrowRight, ArrowUpRight, Menu, Moon, Sun } from "lucide-react";
import { Assembly } from "./assembly.jsx";
import site from "./site.json";

const repo = "https://github.com/noxfabricai/nf-ui";
const links = [
  ["Components", "./reference.html#Theme"],
  ["Playgrounds", "./reference.html#Log-playground"],
  ["Documentation", "./reference.html"],
  ["GitHub", repo],
];
const command = "npx @noxfabric/cli init";
const usage = `import "@noxfabric/ui/styles.css"
import { Theme, TraceWaterfall } from "@noxfabric/ui"

export function Request({ spans }) {
  return (
    <Theme theme="system">
      <TraceWaterfall spans={spans} />
    </Theme>
  )
}`;
const stack = [
  ["React", "18 and 19", "./reference.html#Installation"],
  ["Vite", "Starter with typed data adapters", "./starter/"],
  ["Next.js", "App Router and Pages Router", repo + "/tree/main/templates/nextjs-app-router-starter#readme"],
  ["shadcn", "Copy the source of one component", "./reference.html#shadcn-registry"],
];

function Logo() {
  return (
    <a href="./" className="logo" aria-label="NF-UI home">
      <svg viewBox="0 0 36 28" fill="currentColor" aria-hidden="true">
        <path d="M10 2h6L6 26H0ZM20 2h6L16 26h-6ZM30 2h6L26 26h-6Z" />
      </svg>
      nf-ui
    </a>
  );
}
const NavLinks = () =>
  links.map(([label, href]) => (
    <a key={label} href={href}>
      {label}
    </a>
  ));

export function Landing({ Walkthrough, Examples }) {
  const [systemDark, setSystemDark] = useState(false),
    [override, setOverride] = useState(null);
  const dark = override ?? systemDark;
  // The same elements on every render. A change before their code has loaded
  // would make React replace the HTML of these sections with nothing.
  const [walkthrough, examples] = useMemo(
    () =>
      [Walkthrough, Examples].map((Section, i) => (
        <Suspense key={i}>
          <Section />
        </Suspense>
      )),
    [Walkthrough, Examples],
  );
  useEffect(() => {
    const query = matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return (
    <Theme
      className="landing"
      theme={override === null ? "system" : dark ? "dark" : "light"}
    >
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="top">
        <div className="wrap">
          <Logo />
          <nav aria-label="Main">
            <NavLinks />
          </nav>
          <button
            type="button"
            className="icon"
            aria-label={dark ? "Use light theme" : "Use dark theme"}
            onClick={() => setOverride(!dark)}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <details
            className="menu"
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              event.currentTarget.open = false;
              event.currentTarget.querySelector("summary").focus();
            }}
          >
            <summary className="icon" aria-label="Menu">
              <Menu />
            </summary>
            <nav aria-label="Menu">
              <NavLinks />
            </nav>
          </details>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <section className="hero wrap">
          <div>
            <h1>
              Build the <span>control plane.</span>
            </h1>
            <p>
              React components for cloud consoles, developer tools and
              operational dashboards.
            </p>
            <div className="actions">
              <a className="nf-button" data-tone="primary" href="./reference.html#Installation">
                Get started <ArrowRight />
              </a>
              <a className="nf-button" href="./console/">
                Open the live console <ArrowUpRight />
              </a>
            </div>
            <p className="facts">
              {site.components} components, version {site.version}, MIT license
            </p>
          </div>
          <Assembly />
        </section>
        <section id="walkthrough" className="wrap" aria-labelledby="walkthrough-title">
          <h2 id="walkthrough-title">A failed webhook, from message to fix</h2>
          {walkthrough}
        </section>
        <section id="components" className="wrap" aria-labelledby="components-title">
          <h2 id="components-title">The hard parts of a console are already components</h2>
          {examples}
        </section>
        <section id="stack" className="wrap" aria-labelledby="stack-title">
          <h2 id="stack-title">Fits the app you have</h2>
          <ul className="stack">
            {stack.map(([name, text, href]) => (
              <li key={name}>
                <a href={href}>
                  <strong>{name}</strong>
                  <span>{text}</span>
                  <ArrowUpRight />
                </a>
              </li>
            ))}
          </ul>
        </section>
        <Theme
          theme={dark ? "light" : "dark"}
          className="install"
          id="install"
          role="region"
          aria-labelledby="install-title"
        >
          <div className="wrap">
            <div>
              <h2 id="install-title">Start with one command</h2>
              <p>
                It installs the package with npm, pnpm, Yarn or Bun, and prints
                the next steps.
              </p>
              <div className="command">
                <code>{command}</code>
                <CopyButton text={command} label="Copy command" />
              </div>
              <a href="./reference.html#Installation">
                Read the installation guide <ArrowRight />
              </a>
            </div>
            <pre tabIndex={0} role="region" aria-label="Example code">
              {usage}
            </pre>
          </div>
        </Theme>
      </main>
      <footer className="wrap">
        <Logo />
        <nav aria-label="Footer">
          <NavLinks />
          <a href={repo + "/blob/main/CHANGELOG.md"}>Changelog</a>
          <a href={repo + "/blob/main/docs/accessibility.md"}>Accessibility</a>
          <a href="./llms.txt">llms.txt</a>
        </nav>
      </footer>
    </Theme>
  );
}
