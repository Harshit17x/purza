import ExcelJS from "exceljs";
import {
  parseStockText,
  parseTable,
  readCsv,
  rowsFromRegister,
  type ColumnRole,
} from "@purza/core";
import {
  IngestPreview,
  REVIEW_THRESHOLD,
  type IngestCommitBody,
  type IngestCommitResult,
  type IngestKind,
  type IngestRow,
  type StockSource,
} from "@purza/shared";
import type { Db, Sql } from "@/lib/db/client";
import { getNormaliser } from "./engine";
import { registerReader } from "./llm";

/**
 * Stock import: read → preview (stored, nothing published) → the supplier taps which rows to
 * publish → inventory. Rows under the review threshold are published only on an explicit accept,
 * which also stamps reviewed_at (the DB refuses unreviewed low-confidence stock).
 */

export type IngestError = {
  ok: false;
  code: "validation" | "not_found" | "upstream_timeout";
  message: string;
};

const newId = () => `ing_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;

async function store(
  db: Db,
  orgId: string,
  kind: IngestKind,
  source: StockSource,
  rows: IngestRow[],
  mapping?: Record<string, ColumnRole>,
): Promise<IngestPreview | IngestError> {
  const [org] = await db`select id from orgs where id = ${orgId}`;
  if (!org) return { ok: false, code: "not_found", message: `No org ${orgId}` };
  if (!rows.length) return { ok: false, code: "validation", message: "No stock lines found" };
  const preview = IngestPreview.parse({
    ingestId: newId(),
    orgId,
    kind,
    source,
    ...(mapping ? { columnMapping: mapping } : {}),
    rows,
  });
  await db`
    insert into ingests (id, org_id, kind, source, column_mapping, rows)
    values (${preview.ingestId}, ${orgId}, ${kind}, ${source}, ${mapping ? db.json(mapping) : null},
            ${db.json(rows as never)})`;
  return preview;
}

/** A typed list ("6205 ke 4, 6310 ke 2"), or a voice-note transcript (read with less certainty). */
export function previewText(db: Db, orgId: string, text: string, opts: { voice?: boolean } = {}) {
  const rows = parseStockText(text, getNormaliser(), opts.voice ? 0.85 : 1);
  return store(db, orgId, "text", opts.voice ? "voice" : "confirmed_reply", rows);
}

/** CSV or Excel, any headers. */
export async function previewSpreadsheet(
  db: Db,
  orgId: string,
  file: { bytes: Buffer; name: string },
) {
  let header: string[] = [];
  let body: string[][] = [];
  if (/\.xlsx$/i.test(file.name)) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(file.bytes as never);
    const sheet = wb.worksheets[0];
    const all: string[][] = [];
    sheet?.eachRow((row) => {
      const cells = (row.values as unknown[]).slice(1).map((v) => cellText(v));
      if (cells.some(Boolean)) all.push(cells);
    });
    const h = all.findIndex((r) => r.filter(Boolean).length >= 2);
    if (h >= 0) [header, body] = [all[h]!, all.slice(h + 1)];
  } else if (/\.(csv|tsv|txt)$/i.test(file.name)) {
    ({ header, rows: body } = readCsv(file.bytes.toString("utf8")));
  } else {
    return { ok: false, code: "validation", message: "Send a .csv or .xlsx file" } as IngestError;
  }
  if (!header.length)
    return { ok: false, code: "validation", message: "The sheet looks empty" } as IngestError;
  const t = parseTable(header, body.slice(0, 2000), getNormaliser());
  return store(db, orgId, "csv", "spreadsheet", t.rows, t.mapping);
}

function cellText(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") {
    const o = v as { text?: string; result?: unknown; richText?: { text: string }[] };
    if (o.richText)
      return o.richText
        .map((r) => r.text)
        .join("")
        .trim();
    if (o.text) return String(o.text).trim();
    if (o.result !== undefined) return String(o.result).trim();
  }
  return String(v).trim();
}

/** Photo of a paper register, read by the optional (free) vision model. */
export async function previewRegister(db: Db, orgId: string, mediaUrl: string) {
  const reader = registerReader();
  if (!reader) {
    return {
      ok: false,
      code: "validation",
      message: "Reading register photos needs GEMINI_API_KEY; type the list instead",
    } as IngestError;
  }
  const reading = await reader.read(mediaUrl);
  if (!reading)
    return {
      ok: false,
      code: "upstream_timeout",
      message: "Couldn't read that photo",
    } as IngestError;
  return store(db, orgId, "photo", "paper_photo", rowsFromRegister(reading, getNormaliser()));
}

/** Publishes the accepted rows. Older stock of the same part from the same org is superseded. */
export async function commitIngest(
  sql: Sql,
  body: IngestCommitBody,
  now = new Date(),
): Promise<IngestCommitResult | IngestError> {
  return sql.begin(async (tx): Promise<IngestCommitResult | IngestError> => {
    const [ing] = await tx`
      select org_id, source::text as source, rows, committed_at from ingests where id = ${body.ingestId} for update`;
    if (!ing) return { ok: false, code: "not_found", message: `No import ${body.ingestId}` };
    if (ing.committed_at) return { ok: false, code: "validation", message: "Already published" };
    const byId = new Map((ing.rows as IngestRow[]).map((r) => [r.rowId, r]));
    let committed = 0;
    for (const pick of new Map(body.rows.map((p) => [p.rowId, p])).values()) {
      const row = byId.get(pick.rowId);
      if (!row || !pick.accept) continue;
      const partId = pick.edit?.canonicalPartId ?? row.partGuess?.canonicalPartId ?? null;
      const qty = pick.edit?.qty ?? row.qty;
      if (!partId || qty === null) continue; // nothing a buyer could match yet
      const reviewed = row.confidence < REVIEW_THRESHOLD || !!pick.edit;
      await tx`
        update inventory set published = false
        where org_id = ${ing.org_id} and part_id = ${partId} and published`;
      await tx`
        insert into inventory (org_id, part_id, raw_text, qty, unit, source, confidence, confirmed_at,
                               reviewed_at, published, created_at)
        values (${ing.org_id}, ${partId}, ${row.rawText}, ${qty}, ${pick.edit?.unit ?? row.unit},
                ${ing.source}, ${reviewed ? 1 : row.confidence}, ${now}, ${reviewed ? now : null}, true, ${now})`;
      committed++;
    }
    await tx`update ingests set committed_at = ${now} where id = ${body.ingestId}`;
    return { committed, skipped: byId.size - committed };
  });
}

/** Commit helper for chat buttons: "sure" = only confident rows, "all" = every row with a part. */
export async function commitChoice(
  sql: Sql,
  ingestId: string,
  choice: "sure" | "all",
  now = new Date(),
) {
  const [ing] = await sql`select rows from ingests where id = ${ingestId}`;
  if (!ing) return { ok: false, code: "not_found", message: "No such import" } as IngestError;
  const rows = (ing.rows as IngestRow[]).map((r) => ({
    rowId: r.rowId,
    accept: choice === "all" || !r.needsReview,
  }));
  return commitIngest(sql, { ingestId, rows }, now);
}

/** Chat summary of a preview: sure rows, rows to check, and what can't be used. */
export function previewSummary(p: IngestPreview): { text: string; sure: number; usable: number } {
  const usable = p.rows.filter((r) => r.partGuess?.canonicalPartId && r.qty !== null);
  const sure = usable.filter((r) => !r.needsReview);
  const line = (r: IngestRow) => {
    const what = r.partGuess?.designation ?? `"${r.rawText}"`;
    const qty = r.qty === null ? "qty?" : `× ${r.qty}`;
    const mark =
      !r.partGuess?.canonicalPartId || r.qty === null ? "❓" : r.needsReview ? "⚠️" : "✅";
    return `${mark} ${what} ${qty}`;
  };
  const shown = p.rows.slice(0, 25).map(line);
  const more = p.rows.length > 25 ? [`…and ${p.rows.length - 25} more`] : [];
  const text = [
    `Read ${p.rows.length} line${p.rows.length === 1 ? "" : "s"}: ✅ ${sure.length} sure · ⚠️ ${usable.length - sure.length} to check · ❓ ${p.rows.length - usable.length} unclear`,
    ...shown,
    ...more,
    "",
    "Nothing is shown to buyers until you publish.",
  ].join("\n");
  return { text, sure: sure.length, usable: usable.length };
}
