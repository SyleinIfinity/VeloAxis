import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";

export default defineConfig({
  testDir: "./specs",
  testMatch:
    /(?:account-modules|account-orders|storefront-preview|catalog|product-detail)\.spec\.ts/,
  outputDir: process.env.E2E_OUTPUT_DIR ?? "./test-results",
  use: {
    baseURL: "http://127.0.0.1:5173",
    launchOptions: { executablePath: process.env.E2E_CHROMIUM_EXECUTABLE },
  },
  webServer: {
    command: "npm --prefix frontend run dev",
    cwd: fileURLToPath(new URL("../..", import.meta.url)),
    url: "http://127.0.0.1:5173",
    reuseExistingServer: !process.env.CI,
    env: { VITE_CATALOG_MODE: "fixture" },
  },
});
