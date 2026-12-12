import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { z } from "zod";
import * as shared from "../src";

/** Every ```json <SchemaName> block in docs/CONTRACT.md must parse with that schema. */
const docPath = fileURLToPath(new URL("../../../docs/CONTRACT.md", import.meta.url));
const doc = readFileSync(docPath, "utf8");
const blocks = [...doc.matchAll(/```json (\w+)\n([\s\S]*?)```/g)].map((m, i) => ({
  name: m[1]!,
  json: m[2]!,
  index: i,
}));

describe("docs/CONTRACT.md examples", () => {
  it("has examples", () => {
    expect(blocks.length).toBeGreaterThanOrEqual(10);
  });

  it.each(blocks)("$name example #$index matches the schema", ({ name, json }) => {
    const schema = (shared as Record<string, unknown>)[name] as z.ZodType | undefined;
    expect(schema, `no exported schema named ${name}`).toBeDefined();
    const result = schema!.safeParse(JSON.parse(json));
    expect(result.success, JSON.stringify(result.error?.issues, null, 2)).toBe(true);
  });

  it("states the current CONTRACT_VERSION", () => {
    expect(doc).toContain(`# Purza contract — v${shared.CONTRACT_VERSION}`);
  });

  it("documents every event type", () => {
    for (const t of shared.EVENT_TYPES) expect(doc).toContain(`\`${t}\``);
  });
});
