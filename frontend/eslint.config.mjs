import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Third-party source added through component registries
    "src/lib/dotmatrix-*",
    "src/components/ui/{animated-theme-toggler,animated-shiny-text,blur-fade,border-beam,flickering-grid,dotm-square-3,ripple,shimmer-button,silk,number-ticker,magic-card,animated-circular-progress-bar}.tsx",
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
