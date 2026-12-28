import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" keeps every asset relative, so the build also runs from a subfolder.
export default defineConfig({ base: "./", plugins: [react()] });
