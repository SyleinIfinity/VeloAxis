import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const externalBaseUrl = process.env.E2E_BASE_URL;
const baseURL = externalBaseUrl ?? "http://127.0.0.1:5173";
const repoRoot = fileURLToPath(new URL("../..", import.meta.url));

export default defineConfig({
  testDir: "./specs",
  // Live account tests have their own isolated database/server configuration.
  testIgnore: [
    "**/account-live.spec.ts",
    "**/catalog-live.spec.ts",
    "**/vouchers-live.spec.ts",
    ...(externalBaseUrl ? ["**/storefront-preview.spec.ts"] : []),
  ],
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.E2E_CHROMIUM_EXECUTABLE },
  },
  webServer: externalBaseUrl
    ? undefined
    : [
        {
          command: "make dev-api",
          cwd: repoRoot,
          url: "http://127.0.0.1:8000/api/v1/health/live",
          env: { APP_ENV: "test", DATABASE_URL: "" },
        },
        {
          command: "make dev-web",
          cwd: repoRoot,
          url: baseURL,
          env: { VITE_ACCOUNT_MODE: "local", VITE_CATALOG_MODE: "fixture" },
        },
      ],
});
