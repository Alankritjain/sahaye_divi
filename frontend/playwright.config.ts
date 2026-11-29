import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 45000,
  use: { baseURL: 'http://127.0.0.1:3000', trace: 'retain-on-failure' },
  webServer: [
    { command: 'node ../backend/scripts/test-server.cjs', url: 'http://127.0.0.1:4400/api/health', timeout: 180000, reuseExistingServer: false },
    { command: 'npm run dev -- --host 127.0.0.1 --port 3000 --strictPort', url: 'http://127.0.0.1:3000', env: { VITE_PROXY_TARGET: 'http://127.0.0.1:4400', VITE_API_BASE_URL: '/api' }, reuseExistingServer: false },
  ],
});
