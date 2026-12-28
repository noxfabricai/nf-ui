import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/tests/*.spec.mjs",
  timeout: 20000,
  expect: { timeout: 4000 },
  workers: 2,
  use: {
    baseURL: "http://127.0.0.1:4217",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
    viewport: { width: 1380, height: 900 },
  },
  webServer: [
    {
      command:
        "npm exec -w demo-vite -- vite preview --host 127.0.0.1 --port 4217 --strictPort",
      url: "http://127.0.0.1:4217/docs/",
    },
    {
      command: "npm run start -w demo-next -- -H 127.0.0.1 -p 3217",
      url: "http://127.0.0.1:3217",
    },
    {
      // Build it first with npm run build:template:next.
      command:
        "npm --prefix templates/nextjs-app-router-starter run start -- -H 127.0.0.1 -p 3218",
      url: "http://127.0.0.1:3218",
    },
  ],
});
