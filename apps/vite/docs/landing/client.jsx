import React, { lazy } from "react";
import { hydrateRoot } from "react-dom/client";
import "@fontsource-variable/instrument-sans/index.css";
import "@fontsource/commit-mono/400.css";
import "@noxfabric/ui/styles.css";
import "./landing.css";
import { Landing } from "./page.jsx";

/**
 * The HTML already shows these sections. Their code loads when the visitor gets
 * close, and React takes over the markup that is there.
 */
const near = (id, load) =>
  lazy(
    () =>
      new Promise((resolve, reject) => {
        const observer = new IntersectionObserver(
          ([entry]) => {
            if (!entry.isIntersecting) return;
            observer.disconnect();
            load().then(resolve, reject);
          },
          { rootMargin: "400px" },
        );
        observer.observe(document.getElementById(id));
      }),
  );
const Walkthrough = near("walkthrough", async () => ({
  default: (await import("./walkthrough.jsx")).Walkthrough,
}));
const Examples = near("components", async () => ({
  default: (await import("./examples.jsx")).Examples,
}));
hydrateRoot(
  document.getElementById("root"),
  <Landing Walkthrough={Walkthrough} Examples={Examples} />,
);
