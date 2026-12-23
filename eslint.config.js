import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    ignores: ["**/dist/**", "**/node_modules/**", "artifacts/**", "test-results/**", "playwright-report/**"],
  },
  {
    files: ["scripts/**/*.mjs", "examples/demo/server.mjs", "tests/**/*.mjs", "playwright.config.mjs", "benchmarks/**/*.mjs"],
    languageOptions: { globals: { console: "readonly", fetch: "readonly", document: "readonly", window: "readonly", process: "readonly", Buffer: "readonly", AbortSignal: "readonly", AbortController: "readonly", setImmediate: "readonly", URL: "readonly", setTimeout: "readonly" } },
  },
  {
    files: ["examples/demo/public/*.js"],
    languageOptions: { globals: { document: "readonly", fetch: "readonly" } },
  },
  {
    files: ["**/*.ts"],
    rules: {
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/explicit-module-boundary-types": "off",
      "no-console": ["warn", { allow: ["warn", "error"] }],
    },
  }
);
