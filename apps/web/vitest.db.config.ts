import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** DB integration tests: need `supabase db start` and `pnpm db:seed` first. Run with `pnpm test:db`. */
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    include: ["lib/**/*.db.test.ts"],
    environment: "node",
    fileParallelism: false,
  },
});
