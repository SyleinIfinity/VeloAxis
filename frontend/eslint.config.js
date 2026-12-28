import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/node_modules/**",
      "packages/api-client/generated/schema.ts",
    ],
  },
  eslint.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ["apps/storefront/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@veloaxis/backoffice",
                "@veloaxis/backoffice/*",
                "**/apps/backoffice/**",
                "**/backoffice/src/**",
              ],
              message:
                "Storefront must not import Backoffice source directly (ADR-0008); share code via frontend/packages/.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["apps/backoffice/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@veloaxis/storefront",
                "@veloaxis/storefront/*",
                "**/apps/storefront/**",
                "**/storefront/src/**",
              ],
              message:
                "Backoffice must not import Storefront source directly (ADR-0008); share code via frontend/packages/.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["packages/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@veloaxis/storefront",
                "@veloaxis/storefront/*",
                "@veloaxis/backoffice",
                "@veloaxis/backoffice/*",
                "**/apps/**",
              ],
              message:
                "Shared workspace packages must stay app-agnostic and never import from frontend/apps/.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["apps/**/*.{ts,tsx}", "packages/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "CallExpression[callee.object.name='localStorage'][callee.property.name='setItem'] > Literal[value=/(token|session|auth|password|secret)/i]",
          message:
            "Never persist session tokens or auth secrets in localStorage; use HttpOnly server session cookies.",
        },
      ],
    },
  },
);
