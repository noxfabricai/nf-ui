import { defineConfig } from "@playwright/test";
// Slower runners raise these with environment variables. Unset keeps the usual values.
const slow = Number(process.env.TEST_TIMEOUT_FACTOR || 1);

export default defineConfig({
  testMatch: "**/tests/*.spec.mjs",
  timeout: 20000 * slow,
  expect: { timeout: 4000 * slow },
  workers: Number(process.env.TEST_WORKERS || 2),
  retries: Number(process.env.TEST_RETRIES || 0),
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
