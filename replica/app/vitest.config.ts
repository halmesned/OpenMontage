import { defineConfig } from 'vitest/config';

// Unit tests only; e2e/ is Playwright (npm run e2e).
export default defineConfig({ test: { include: ['src/**/*.test.ts', 'supabase/functions/**/*.test.ts'] } });
