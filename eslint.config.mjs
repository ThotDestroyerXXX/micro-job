import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    // Code that reaches the browser may only take *types* from the database
    // layer; value imports would ship Drizzle to every visitor.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/db/**", "src/modules/*/server/**", "src/lib/auth.ts"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              // Everything database-related except @/db/enums
              regex: "^(@/db(/schema|/selects)?|drizzle-orm(/.*)?)$",
              allowTypeImports: true,
              message: "Use `import type`, or take option lists from @/db/enums.",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
  ]),
]);
