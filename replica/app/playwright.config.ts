// E2E against the web build of the app on local data (no Supabase). Run: npm run e2e
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  expect: { timeout: 20_000 },
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:8081',
    viewport: { width: 390, height: 844 },
    timezoneId: 'Asia/Riyadh',
    locale: 'ar-SA',
    trace: 'off',
  },
  webServer: {
    command: 'EXPO_OFFLINE=1 CI=1 npx expo start --web --port 8081',
    url: 'http://localhost:8081',
    reuseExistingServer: true,
    timeout: 240_000,
    env: { EXPO_PUBLIC_SUPABASE_URL: '', EXPO_PUBLIC_SUPABASE_ANON_KEY: '' },
  },
});
