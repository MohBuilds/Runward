import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
export default defineConfig([
  ...nextVitals, ...nextTs,
  // Historical renderer is isolated until its screens are migrated to React.
  globalIgnores([".next/**", "dist/**", ".npm-cache/**", "docs/archive/**", "public/**", "src/features/prototype/mount.js", "next-env.d.ts"]),
]);
