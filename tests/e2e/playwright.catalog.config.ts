import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
// UI-local suite deliberately does not require make, Python, a database or cloud access.
export default defineConfig({
  testDir: "./specs",
  testMatch: /(?:catalog|product-detail|storefront-preview|checkout|checkout-repository|account-orders)\.spec\.ts/,
  use: {
    baseURL: "http://127.0.0.1:5173",
    launchOptions: { executablePath: process.env.E2E_CHROMIUM_EXECUTABLE },
  },
  webServer: {
    command: "npm --prefix frontend run dev",
    cwd: fileURLToPath(new URL("../..", import.meta.url)),
    url: "http://127.0.0.1:5173",
    env: { VITE_CATALOG_MODE: "fixture", VITE_ACCOUNT_MODE: "local" },
  },
});
