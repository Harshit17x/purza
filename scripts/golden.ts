import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "csv-parse/sync";
import { z } from "zod";
import { buildAliasIndex, buildCatalog, matchBaseline, type MatchResult } from "@purza/core";

/**
 * pnpm test:golden [--min=0.95]
 * Runs the normaliser on data/golden/normalise.csv. `expected` is a part id, ASK (must ask a question;
 * `base` is the designation it should ask about) or NONE (must not match anything).
 * Without --min it always exits 0 (Phase 1: accuracy may be low). With --min it fails below the bar.
 */

const Row = z.object({
  input: z.string().min(1),
  expected: z.string().min(1),
  base: z.string(),
  family: z.string(),
  category: z.string(),
  note: z.string(),
});
type Row = z.infer<typeof Row>;

const file = fileURLToPath(new URL("../data/golden/normalise.csv", import.meta.url));
const rows = z
  .array(Row)
  .parse(parse(readFileSync(file, "utf8"), { columns: true, skip_empty_lines: true }));

const catalog = buildCatalog();
const ids = new Set(catalog.parts.map((p) => p.id));
for (const r of rows) {
  if (!["ASK", "NONE"].includes(r.expected) && !ids.has(r.expected)) {
    throw new Error(`golden row "${r.input}" expects unknown part ${r.expected}`);
  }
}
const index = buildAliasIndex(catalog.aliases);

const label = (m: MatchResult) =>
  m.kind === "match" ? m.partId : m.kind === "ask" ? `ASK ${m.base}` : "NONE";
const kindOf = (expected: string) =>
  expected === "ASK" ? "ask" : expected === "NONE" ? "none" : "match";

function correct(r: Row, m: MatchResult): boolean {
  if (r.expected === "NONE") return m.kind === "none";
  if (r.expected === "ASK") return m.kind === "ask" && (!r.base || m.base === r.base);
  return m.kind === "match" && m.partId === r.expected;
}

const results = rows.map((r) => {
  const m = matchBaseline(r.input, index);
  return { r, m, ok: correct(r, m) };
});

const pct = (n: number, d: number) => (d ? `${((100 * n) / d).toFixed(1)}%` : "—");
const group = (key: (x: (typeof results)[number]) => string) => {
  const out: Record<string, { rows: number; correct: number; accuracy: string }> = {};
  for (const x of results) {
    const k = key(x);
    out[k] ??= { rows: 0, correct: 0, accuracy: "" };
    out[k].rows++;
    if (x.ok) out[k].correct++;
  }
  for (const v of Object.values(out)) v.accuracy = pct(v.correct, v.rows);
  return out;
};

const total = results.filter((x) => x.ok).length;
const accuracy = total / results.length;
const falsePositives = results.filter((x) => x.r.expected === "NONE" && x.m.kind === "match");
const wrongPart = results.filter(
  (x) => kindOf(x.r.expected) === "match" && x.m.kind === "match" && !x.ok,
);

console.log(`\nGolden set: ${results.length} rows · normaliser: Phase 1 baseline (alias lookup)\n`);
console.log("By family");
console.table(group((x) => x.r.family || "(negative)"));
console.log("By category");
console.table(group((x) => x.r.category));

const confusion: Record<string, Record<string, number>> = {};
for (const x of results) {
  const exp = kindOf(x.r.expected);
  const got = x.m.kind === "match" && exp === "match" && !x.ok ? "wrong part" : x.m.kind;
  confusion[`expected ${exp}`] ??= { match: 0, "wrong part": 0, ask: 0, none: 0 };
  confusion[`expected ${exp}`]![got]! += 1;
}
console.log("Confusion (rows = expected, columns = got)");
console.table(confusion);

console.log(`Accuracy: ${total}/${results.length} = ${pct(total, results.length)}`);
console.log(
  `False positives on negatives: ${falsePositives.length} · wrong part on positives: ${wrongPart.length}`,
);
for (const x of [...falsePositives, ...wrongPart])
  console.log(`  ✗ "${x.r.input}" → ${label(x.m)} (expected ${x.r.expected})`);

const min = Number(process.argv.find((a) => a.startsWith("--min="))?.slice(6) ?? NaN);
if (!Number.isNaN(min) && accuracy < min) {
  console.error(`\nBelow the required ${pct(min, 1)}.`);
  process.exit(1);
}
