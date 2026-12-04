import { defineConfig, devices } from "@playwright/test";
// QA matrix: run with `npm run qa` (local preview build) or QA_BASE=https://epub.co.il npm run qa:prod
const base = process.env.QA_BASE || "http://localhost:4173";
const desktop = { viewport: { width: 1440, height: 900 }, locale: "he-IL" };
export default defineConfig({
  testDir: "tests/qa",
  timeout: 180000,
  workers: Number(process.env.QA_WORKERS || 3),
  reporter: [["list"], ["json", { outputFile: (process.env.QA_OUT || "artifacts/qa") + "/results.json" }]],
  use: { baseURL: base, launchOptions: { args: ["--no-sandbox"] } },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], ...desktop } },
    { name: "firefox", use: { ...devices["Desktop Firefox"], ...desktop, launchOptions: {} }, grep: /@matrix|@safety|@a11y/ },
    { name: "webkit", use: { ...devices["Desktop Safari"], ...desktop, launchOptions: {} }, grep: /@matrix|@safety|@a11y/ },
    { name: "iphone", use: { ...devices["iPhone 14"], locale: "he-IL", launchOptions: {} }, grep: /@matrix|@safety|@a11y/ },
    { name: "pixel", use: { ...devices["Pixel 7"], locale: "he-IL" }, grep: /@matrix|@safety|@a11y/ },
  ],
  webServer: process.env.QA_BASE ? undefined : [{ command: "npm run preview -- --port 4173 --strictPort", url: "http://localhost:4173/writer/", reuseExistingServer: true }],
});
