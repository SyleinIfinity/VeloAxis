import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const root = fileURLToPath(new URL("../..", import.meta.url));

function app(name: string, port: number) {
  return {
    command: `npm --prefix frontend run dev:${name} -- --port ${port}`,
    cwd: root,
    url: `http://127.0.0.1:${port}`,
    env: {
      // Intercept all expected data in the browser. Never contact a configured DB/API.
      VELOAXIS_API_TARGET: "http://127.0.0.1:1",
      VITE_CATALOG_MODE: "api",
      VITE_STOREFRONT_URL: "http://127.0.0.1:5273",
    },
  };
}

export default defineConfig({
  testDir: "./split",
  use: {
    launchOptions: { executablePath: process.env.E2E_CHROMIUM_EXECUTABLE },
  },
  webServer: [app("storefront", 5273), app("backoffice", 5280)],
});
