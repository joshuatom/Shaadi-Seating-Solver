import { defineConfig } from "vitest/config";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  test: { include: ["tests/**/*.test.jsx"], globals: true, server: { deps: { inline: [/@react-three/] } } },
});
