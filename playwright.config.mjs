import { defineConfig } from '@playwright/test';

// The site is static: serve the repository root over http so the service worker,
// the manifest and the fetch to raw.githubusercontent all behave like production.
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:8123',
    viewport: { width: 390, height: 844 },
  },
  webServer: {
    command: 'python3 -m http.server 8123 --bind 127.0.0.1',
    url: 'http://127.0.0.1:8123/index.html',
    reuseExistingServer: true,
    timeout: 20000,
  },
});
