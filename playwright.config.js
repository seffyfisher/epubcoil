import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/writer.spec.js",
  timeout: 120000,
  use: {
    baseURL: "http://localhost:4173",
    viewport: { width: 1440, height: 900 },
    launchOptions: { args: ["--no-sandbox"] },
  },
  webServer: {
    command: "npm run preview -- --port 4173 --strictPort",
    url: "http://localhost:4173/writer/",
  },
});
