import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
if (!process.env.ACCOUNT_E2E_DATABASE_URL)
  throw new Error(
    "Set ACCOUNT_E2E_DATABASE_URL to isolated veloaxis_account03_e2e_test on loopback",
  );
export default defineConfig({
  testDir: "./specs",
  testMatch: /(?:catalog|account)-live\.spec\.ts/,
  workers: 1,
  outputDir: process.env.E2E_OUTPUT_DIR ?? "./test-results",
  use: {
    baseURL: "http://127.0.0.1:5174",
    launchOptions: { executablePath: process.env.E2E_CHROMIUM_EXECUTABLE },
  },
  webServer: [
    {
      command:
        "uv run --locked python -m scripts.prepare_account_e2e && uv run --locked uvicorn scripts.serve_account_e2e:app --host 127.0.0.1 --port 8011",
      cwd: fileURLToPath(new URL("../../backend", import.meta.url)),
      url: "http://127.0.0.1:8011/api/v1/health/live",
      env: { APP_ENV: "test", MAIL_FUNCTION_URL: "http://127.0.0.1:18082" },
    },
    {
      command: "npm --prefix frontend run dev -- --port 5174",
      cwd: repoRoot,
      url: "http://127.0.0.1:5174",
      env: {
        VITE_CATALOG_MODE: "api",
        VELOAXIS_API_TARGET: "http://127.0.0.1:8011",
      },
    },
  ],
});
