import { defineConfig } from "@playwright/test";

/**
 * End-to-end smoke tests (brief Phase 7). They run against a running app + backend:
 *
 *   E2E_BASE_URL         default http://localhost:5173 (npm run dev with the API on :8000)
 *   E2E_LEARNER_EMAIL    seeded learner account (onboarded)
 *   E2E_LEARNER_PASSWORD
 *   E2E_ADMIN_EMAIL      seeded admin account
 *   E2E_ADMIN_PASSWORD
 *   PW_CHANNEL           optional: "msedge" or "chrome" to use an installed browser
 *                        instead of `npx playwright install chromium`
 *
 * J1 registers a new account each run — point it at a test database.
 * Credentials are read from the environment only; never commit them.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:5173",
    locale: "vi-VN",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
    ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
  },
});
