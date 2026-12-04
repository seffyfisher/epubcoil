import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.spec.js",
  testIgnore: "**/qa/**",
  timeout: 120000,
  use: {
    baseURL: "http://localhost:4173",
    viewport: { width: 1440, height: 900 },
    launchOptions: { args: ["--no-sandbox"] },
  },
  webServer: [
    {
      command: "npm run preview -- --port 4173 --strictPort",
      url: "http://localhost:4173/writer/",
    },
    {
      command: "rm -rf sync/.wrangler/state && cd sync && npx wrangler dev --local --port 8793 --var DEV:1 --var EMAIL_ENABLED:1",
      url: "http://localhost:8793/health",
    },
    {
      command:
        "WRITER_BUILD_DIR=artifacts/sync-preview VITE_SYNC_URL=http://localhost:8793 npm run build && npm run preview -- --bypass-lock --outDir artifacts/sync-preview --port 4183 --strictPort",
      url: "http://localhost:4183/writer/",
    },
  ],
});
