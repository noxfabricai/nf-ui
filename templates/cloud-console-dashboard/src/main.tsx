import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@noxfabric/ui/styles.css";
import "@fontsource-variable/instrument-sans/index.css";
import "@fontsource/commit-mono/400.css";
import "./global.css";
import { App } from "./App";

const container = document.getElementById("root");
if (!container) throw new Error("Missing the #root element in index.html");

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
