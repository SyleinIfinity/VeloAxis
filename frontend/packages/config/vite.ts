import { cpSync } from "node:fs";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";

export function webApp(name: "storefront" | "backoffice") {
  return defineConfig(({ mode }) => {
    const root = process.cwd();
    const env = loadEnv(mode, root, "VELOAXIS_");
    const office = name === "backoffice";
    const publicDir = resolve(root, "../../public");
    const api = office
      ? "^/api/v1/(internal|staff|operations|admin|media)(/|\\?|$)"
      : "^/api/v1/(?!(internal|staff|operations|admin|auth/staff)(/|\\?|$))";

    return {
      publicDir,
      plugins: [
        react(),
        tailwindcss(),
        office && {
          name: "office-brand-assets",
          apply: "build",
          writeBundle({ dir }) {
            for (const asset of ["fonts", "media/brand"]) {
              cpSync(resolve(publicDir, asset), resolve(dir!, asset), { recursive: true });
            }
          },
        },
      ],
      build: { copyPublicDir: !office },
      server: {
        host: "127.0.0.1",
        port: office ? 5180 : 5173,
        strictPort: true,
        proxy: {
          [api]: {
            target: env.VELOAXIS_API_TARGET || "http://127.0.0.1:8000",
            configure(proxy) {
              // Local ports share a cookie jar. Forward only the current app's session.
              proxy.on("proxyReq", (upstream, req) => {
                const cookies = (req.headers.cookie || "").split(/;\s*/).filter((cookie) =>
                  office ? cookie.startsWith("veloaxis_internal_session=")
                         : !cookie.startsWith("veloaxis_internal_session="),
                );
                if (cookies.length) upstream.setHeader("cookie", cookies.join("; "));
                else upstream.removeHeader("cookie");
              });
            },
          },
          "^/(api/|internal/v1/)": { bypass: () => false },
        },
      },
    };
  });
}
