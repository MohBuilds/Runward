import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
export default defineConfig([
  ...nextVitals, ...nextTs,
  { files: ["src/components/ui/globe.tsx", "src/components/globe-demo.tsx"], rules: { "@typescript-eslint/no-explicit-any": "off", "@typescript-eslint/no-unused-vars": "off", "react-hooks/exhaustive-deps": "off", "react-hooks/immutability": "off", "react-hooks/purity": "off", "prefer-const": "off", "no-var": "off" } },
  globalIgnores([".next/**", ".state/**", "public/**", "next-env.d.ts"]),
]);
