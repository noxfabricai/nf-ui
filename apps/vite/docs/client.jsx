import React from "react";
import { hydrateRoot } from "react-dom/client";
import "@fontsource-variable/instrument-sans/index.css";
import "@fontsource/commit-mono/400.css";
import "@noxfabric/ui/styles.css";
import "./docs.css";
import { Page } from "./page.jsx";
hydrateRoot(document.getElementById("root"), <Page />);
