import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // What runs in the browser gets by on types and names. The schemas would bring the whole validation library along.
    files: ["src/components/**", "src/lib/board/**", "src/lib/client/**", "src/lib/player/**"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        { paths: [{ name: "@/lib/lesson/schema", allowTypeImports: true, message: "Import names and lists from @/lib/lesson/vocabulary: the schemas pull zod into the browser." }] },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
