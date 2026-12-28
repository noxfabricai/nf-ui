import { hydrateRoot } from "react-dom/client";
import "@noxfabric/ui/styles.css";
import { App } from "./App";

const root = document.getElementById("root");
if (!root) throw new Error("Missing root");
hydrateRoot(root, <App />);
