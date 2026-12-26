import { defineConfig, devices } from '@playwright/test';

// 4174 so the reader suite never reuses another app's dev server on 4173 (e.g. the writer's vite preview).
const port = Number(process.env.READER_PORT) || 4174;
const chromeLaunch = {
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' }),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
};

export default defineConfig({
  testDir: './tests',
  timeout: 60000,
  workers: 1,
  fullyParallel: false,
  webServer: {
    command: `PORT=${port} node tests/serve.mjs`,
    port,
    reuseExistingServer: true,
  },
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'mobile',
      use: {
        browserName: 'chromium',
        launchOptions: chromeLaunch,
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      },
    },
    {
      name: 'desktop',
      use: {
        browserName: 'chromium',
        launchOptions: chromeLaunch,
        viewport: { width: 1280, height: 800 },
      },
    },
    {
      name: 'webkit-desktop',
      testMatch: /pdf(-sound|-upgrade)?\.spec\.mjs/,
      use: {
        browserName: 'webkit',
        viewport: { width: 1280, height: 800 },
      },
    },
    {
      name: 'webkit-mobile',
      testMatch: /pdf(-sound|-upgrade)?\.spec\.mjs/,
      use: {
        browserName: 'webkit',
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      },
    },
    {
      name: 'iPhone 14',
      use: {
        ...devices['iPhone 14'],
        browserName: 'chromium',
        launchOptions: chromeLaunch,
      },
    },
    {
      name: 'Pixel 7',
      use: {
        ...devices['Pixel 7'],
        browserName: 'chromium',
        launchOptions: chromeLaunch,
      },
    },
  ],
});
