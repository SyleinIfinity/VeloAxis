import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";

if (!process.env.VOUCHERS_E2E_DATABASE_URL)
  throw new Error(
    "Set VOUCHERS_E2E_DATABASE_URL to isolated loopback/veloaxis_vouchers04_e2e_test",
  );
export default defineConfig({
  testDir: "./specs",
  testMatch: /vouchers-live\.spec\.ts/,
  workers: 1,
  outputDir: process.env.E2E_OUTPUT_DIR ?? "./test-results",
  use: {
    baseURL: "http://127.0.0.1:5175",
    launchOptions: { executablePath: process.env.E2E_CHROMIUM_EXECUTABLE },
  },
  webServer: [
    {
      command:
        "uv run --locked python -m scripts.prepare_vouchers_e2e && uv run --locked uvicorn scripts.serve_vouchers_e2e:app --host 127.0.0.1 --port 8012",
      cwd: fileURLToPath(new URL("../../backend", import.meta.url)),
      url: "http://127.0.0.1:8012/api/v1/health/live",
    },
    {
      command: "npm --prefix frontend run dev -- --port 5175",
      cwd: fileURLToPath(new URL("../..", import.meta.url)),
      url: "http://127.0.0.1:5175",
      env: {
        VITE_CATALOG_MODE: "api",
        VELOAXIS_API_TARGET: "http://127.0.0.1:8012",
      },
    },
  ],
});
