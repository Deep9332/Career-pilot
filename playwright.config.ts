import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'https://career-pilot-six-phi.vercel.app',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: process.env.RUN_LOCAL_SERVER
    ? [
        {
          command: 'cmd.exe /c "set NODE_OPTIONS=--max-old-space-size=4096 && npm.cmd run dev:server"',
          url: 'http://localhost:3000/api/health',
          reuseExistingServer: true,
          timeout: 120000,
        },
        {
          command: 'cmd.exe /c "set NODE_OPTIONS=--max-old-space-size=4096 && npm.cmd run dev:client"',
          url: 'http://localhost:5173',
          reuseExistingServer: true,
          timeout: 120000,
        },
      ]
    : undefined,
});
