import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  timeout: 90000,
  workers: 1,
  webServer: [
    {
      command: 'tsx tests/support/browser-api.ts',
      url: 'http://127.0.0.1:4000/health',
      reuseExistingServer: false,
    },
    {
      command: 'npm run admin',
      url: 'http://localhost:5173',
      reuseExistingServer: false,
    },
    {
      command: 'npm run tracking',
      url: 'http://localhost:5174',
      reuseExistingServer: false,
    },
    {
      command: 'npm run mobile:web',
      url: 'http://localhost:8081',
      reuseExistingServer: false,
      timeout: 120000,
    },
  ],
});
