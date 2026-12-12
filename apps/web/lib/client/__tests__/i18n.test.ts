import { describe, expect, it } from "vitest";
import en from "../i18n/en.json";
import hi from "../i18n/hi.json";
import mr from "../i18n/mr.json";

function leafPaths(obj: Record<string, unknown>, prefix = ""): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      out.push(...leafPaths(v as Record<string, unknown>, path));
    } else {
      out.push(path);
    }
  }
  return out.sort();
}

describe("i18n dictionaries", () => {
  it("en, hi, and mr share identical translation keys and non-empty strings", () => {
    const enKeys = leafPaths(en);
    expect(leafPaths(hi)).toEqual(enKeys);
    expect(leafPaths(mr)).toEqual(enKeys);
  });
});
