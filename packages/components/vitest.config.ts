import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { createRequire } from "node:module";

// One shared copy of React (Bun's isolated installs may not hoist it), as in
// packages/webapp/vitest.config.ts.
const require = createRequire(import.meta.url);
const pkgDir = (name: string) => path.dirname(require.resolve(`${name}/package.json`));

export default defineConfig({
  plugins: [react()],
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: { react: pkgDir("react"), "react-dom": pkgDir("react-dom") },
  },
  test: {
    environment: "happy-dom",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    // Tests live outside src, so the Rollup build and the published types
    // never see them.
    include: ["tests/**/*.test.{ts,tsx}"],
    css: false,
    // Node 25+ Web Storage shadows happy-dom's localStorage (see the webapp config).
    execArgv: process.allowedNodeEnvironmentFlags.has("--experimental-webstorage")
      ? ["--no-experimental-webstorage"]
      : [],
  },
});
