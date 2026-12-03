import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["**/*.d.ts"],
      reporter: ["text"],
      thresholds: {
        autoUpdate: (value: number) => Math.floor(value),
        lines: 53,
        branches: 63,
        functions: 70,
        statements: 53,
      },
    },
    environment: "node",
    include: ["tests/**/*.test.ts"],
    passWithNoTests: true,
  },
});
