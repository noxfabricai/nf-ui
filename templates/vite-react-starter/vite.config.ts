import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" keeps every asset relative, so the same build works from a
// subfolder such as the docs preview as well as from a domain root.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: { outDir: "dist" },
});
