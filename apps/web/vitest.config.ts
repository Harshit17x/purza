import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["mocks/**/*.test.ts"],
    environment: "node",
  },
});
