import { defineConfig } from "@playwright/test";

export default defineConfig({
  testMatch: "**/tests/react18-consumer/react18.spec.mjs",
  timeout: 20_000,
  use: {
    baseURL: "http://127.0.0.1:4228",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: "npm --prefix tests/react18-consumer run preview",
    url: "http://127.0.0.1:4228",
  },
});
