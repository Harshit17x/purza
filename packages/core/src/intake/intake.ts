import type { MissingQuestion, ParsedPart, PartFamily, RawInput, Urgency } from "@purza/shared";
import { CLOSURE_LABELS, type Variant } from "../catalog";
import type { CanonicalMatcher } from "../normalise/canonical";
import type { Designation, Normaliser } from "../normalise/designation";
import {
  acceptsUsedIn,
  brandStrictIn,
  parseBrand,
  parseClusterHint,
  parseQty,
  parseUrgency,
} from "../normalise/text";
import type { PhotoReader, TextExtraction, TextExtractor, Transcriber } from "./llm";

/**
 * Intake: raw message → ParsedPart + at most one question. Rules first; the text model is consulted
 * only when the rules find nothing, and its answer goes back through the same rules.
 */

export interface IntakeDeps {
  normaliser: Normaliser;
  canonical: CanonicalMatcher;
  text?: TextExtractor;
  photo?: PhotoReader;
  transcriber?: Transcriber;
}

export type IntakeSource = "rules" | "llm" | "vision" | "none";

export interface IntakeResult {
  parsed: ParsedPart;
  confidence: number;
  /** The one question to ask, or null when the part is identified. */
  question: MissingQuestion | null;
  urgency?: Urgency;
  clusterHint?: string;
  source: IntakeSource;
  /** For voice input: the transcript that was parsed. */
  transcript?: string;
}

/** Families the catalogue covers; others can still be searched by category, without a part id. */
const CATALOGUED: PartFamily[] = ["ball_bearing", "v_belt", "oil_seal"];

const NOUN: Record<PartFamily, string> = {
  ball_bearing: "bearing",
  roller_bearing: "bearing",
  v_belt: "belt",
  timing_belt: "timing belt",
  oil_seal: "oil seal",
  o_ring: "O-ring",
  prox_sensor: "sensor",
  solenoid_valve: "solenoid valve",
  contactor: "contactor",
  other: "part",
};

const CLOSURE_ORDER: Variant[] = ["2rs", "zz", "rs", "z", "open"];
const CLOSURE_SHORT: Record<Variant, string> = {
  "2rs": "2RS",
  zz: "ZZ",
  rs: "RS",
  z: "Z",
  open: "Open",
};
const NOT_SURE = "Not sure: I'll send a photo";

const MEASURE_HINT: Partial<Record<PartFamily, string>> = {
  ball_bearing: "inner diameter × outer diameter × width in mm (e.g. 25x52x15)",
  oil_seal: "shaft (inner) × outer diameter × width in mm (e.g. 35x52x7)",
  v_belt: "top width in mm and the length printed on the belt (e.g. A38 or 13x965)",
};

function closureQuestion(base: string, dims?: Record<string, number>): MissingQuestion {
  const size = dims ? ` (${dims.bore}×${dims.od}×${dims.width} mm)` : "";
  return {
    id: `q_closure_${base}`,
    text: `Which ${base}${size} do you need?`,
    choices: [...CLOSURE_ORDER.map((v) => `${CLOSURE_SHORT[v]}: ${CLOSURE_LABELS[v]}`), NOT_SURE],
  };
}

function widthQuestion(idOd: string, widths: number[]): MissingQuestion {
  return {
    id: `q_width_${idOd}`,
    text: `What is the width (thickness) of the ${idOd.replace("x", "×")} oil seal?`,
    choices: [...widths.map((w) => `${w} mm`), "Not sure: I'll measure it"],
  };
}

const designationQuestion = (family: PartFamily): MissingQuestion => ({
  id: `q_designation_${family}`,
  text: `What number is printed on the ${NOUN[family]}? You can also send a photo of it.`,
});

const WHAT_PART: MissingQuestion = {
  id: "q_what_part",
  text: "Which part do you need? Send the number printed on it, or a photo.",
};

const measureQuestion = (family: PartFamily | null, why: string): MissingQuestion => {
  const hint = family && MEASURE_HINT[family];
  return {
    id: `q_measure_${family ?? "part"}`,
    text: `${why} ${hint ? `Please measure it: ${hint}.` : "Please type the number printed on the part."} Or send a closer photo of the printed side.`,
  };
};

interface Extras {
  qty?: number | null;
  brand?: string | null;
}

/** ParsedPart + question for a designation result. */
function fromDesignation(
  d: Designation,
  text: string,
  deps: IntakeDeps,
  source: IntakeSource,
  extras: Extras = {},
): IntakeResult | null {
  const { qty, stated } = parseQty(text);
  const common = {
    qty: stated ? qty : (extras.qty ?? qty),
    acceptsEquivalent: !brandStrictIn(text),
    acceptsUsed: acceptsUsedIn(text),
    ...((parseBrand(text) ?? extras.brand)
      ? { brandPref: (parseBrand(text) ?? extras.brand)! }
      : {}),
  };
  const meta = {
    ...(parseUrgency(text) ? { urgency: parseUrgency(text)! } : {}),
    ...(parseClusterHint(text) ? { clusterHint: parseClusterHint(text)! } : {}),
    source,
  };
  const scale = source === "rules" ? 1 : source === "llm" ? 0.9 : 0.85;
  const conf = (x: number) => Math.round(x * scale * 100) / 100;

  if (d.kind === "match") {
    const part = deps.normaliser.part(d.partId)!;
    return {
      parsed: {
        family: d.family,
        designation: part.designation,
        canonicalPartId: part.id,
        dims: part.dims,
        ...common,
      },
      confidence: conf(d.via === "designation" ? 0.95 : 0.9),
      question: null,
      ...meta,
    };
  }
  if (d.kind === "ask") {
    if (d.family === "ball_bearing" && d.base) {
      const dims = deps.normaliser.bearingVariants(d.base)[0]?.dims;
      return {
        parsed: { family: d.family, designation: d.base, ...(dims ? { dims } : {}), ...common },
        confidence: conf(d.reason === "dims_only" ? 0.6 : 0.7),
        question: closureQuestion(d.base, d.reason === "dims_only" ? dims : undefined),
        ...meta,
      };
    }
    if (d.family === "oil_seal" && d.base) {
      const [id, od] = d.base.split("x").map(Number);
      return {
        parsed: { family: d.family, designation: d.base, dims: { id: id!, od: od! }, ...common },
        confidence: conf(0.6),
        question: widthQuestion(d.base, deps.normaliser.sealWidths(d.base)),
        ...meta,
      };
    }
    return {
      parsed: { family: d.family, ...common },
      confidence: conf(0.4),
      question: designationQuestion(d.family),
      ...meta,
    };
  }
  return null;
}

function unidentified(text: string, source: IntakeSource = "none"): IntakeResult {
  const { qty } = parseQty(text);
  const urgency = parseUrgency(text);
  const clusterHint = parseClusterHint(text);
  return {
    parsed: { family: "other", qty, acceptsEquivalent: true, acceptsUsed: acceptsUsedIn(text) },
    confidence: 0.1,
    question: WHAT_PART,
    ...(urgency ? { urgency } : {}),
    ...(clusterHint ? { clusterHint } : {}),
    source,
  };
}

const familyWord = (f: PartFamily | null) => (f ? NOUN[f] : "");

/** Try the model's proposal through the rules, then the canonical matcher (fuzzy tier). */
async function fromExtraction(
  ext: TextExtraction,
  text: string,
  deps: IntakeDeps,
): Promise<IntakeResult | null> {
  if (!ext.isPartRequest) return null;
  const extras = { qty: ext.qty, brand: ext.brand };
  const proposals = [
    ext.designation && `${ext.designation} ${familyWord(ext.family)}`,
    ext.dimsMm?.length === 3 && `${ext.dimsMm.join("x")} ${familyWord(ext.family)}`,
  ].filter((p): p is string => !!p);
  for (const p of proposals) {
    const r = fromDesignation(deps.normaliser.parse(p), text, deps, "llm", extras);
    if (r) return r;
  }
  if (ext.family && ext.designation) {
    const hit = await deps.canonical.match({ family: ext.family, designation: ext.designation });
    if (hit) {
      const part = deps.normaliser.part(hit.partId)!;
      const base = fromDesignation(
        { kind: "match", partId: part.id, family: part.family, via: "designation" },
        text,
        deps,
        "llm",
        extras,
      )!;
      // A fuzzy hit is a guess: keep it, but say so through a lower confidence.
      return { ...base, confidence: Math.min(base.confidence, hit.confidence) };
    }
  }
  if (ext.family && CATALOGUED.includes(ext.family)) {
    return fromDesignation(
      { kind: "ask", family: ext.family, base: "", reason: "no_designation" },
      text,
      deps,
      "llm",
      extras,
    );
  }
  if (ext.family && ext.family !== "other") {
    // Not catalogued yet (sensors, valves, contactors): search by category with the text as written.
    const { qty, stated } = parseQty(text);
    return {
      parsed: {
        family: ext.family,
        ...(ext.designation ? { designation: ext.designation } : {}),
        qty: stated ? qty : (ext.qty ?? qty),
        acceptsEquivalent: !brandStrictIn(text),
        acceptsUsed: acceptsUsedIn(text),
        ...(ext.brand ? { brandPref: ext.brand } : {}),
      },
      confidence: ext.designation ? 0.6 : 0.4,
      question: ext.designation ? null : designationQuestion(ext.family),
      ...(parseUrgency(text) ? { urgency: parseUrgency(text)! } : {}),
      ...(parseClusterHint(text) ? { clusterHint: parseClusterHint(text)! } : {}),
      source: "llm",
    };
  }
  return null;
}

export async function parseText(text: string, deps: IntakeDeps): Promise<IntakeResult> {
  const parts = text
    .split(/\s+(?:and|aur|&|\+|और|आणि)\s+|[,;\n]/i)
    .map((s) => s.trim())
    .filter((s) => deps.normaliser.parse(s).kind === "match");
  if (parts.length > 1)
    return {
      ...unidentified(text),
      question: { id: "q_part", text: "Which part should we search for first?", choices: parts },
    };
  const ruled = fromDesignation(deps.normaliser.parse(text), text, deps, "rules");
  if (ruled) return ruled;
  if (deps.text) {
    const ext = await deps.text.extract(text).catch(() => null);
    const viaModel = ext && (await fromExtraction(ext, text, deps));
    if (viaModel) return viaModel;
  }
  return unidentified(text);
}

export async function readPhoto(
  mediaUrl: string,
  caption: string,
  deps: IntakeDeps,
): Promise<IntakeResult> {
  // A caption with a readable number wins over the photo.
  const fromCaption = caption.trim()
    ? fromDesignation(deps.normaliser.parse(caption), caption, deps, "rules")
    : null;
  if (fromCaption && !fromCaption.question) return fromCaption;

  const reading = deps.photo ? await deps.photo.read(mediaUrl).catch(() => null) : null;
  for (const code of reading?.visibleCodes ?? []) {
    const r = fromDesignation(
      deps.normaliser.parse(`${code} ${familyWord(reading!.family)}`),
      `${caption} ${code}`,
      deps,
      "vision",
      { brand: reading!.brand },
    );
    if (r) return r;
  }
  if (fromCaption) return fromCaption;
  const family = reading?.family ?? null;
  const why = reading
    ? "I could not read a part number in the photo."
    : "I could not read the photo.";
  const base = unidentified(caption, reading ? "vision" : "none");
  return {
    ...base,
    parsed: {
      ...base.parsed,
      family: family ?? "other",
      ...(reading?.brand ? { brandPref: reading.brand } : {}),
    },
    question: measureQuestion(family, why),
  };
}

export async function transcribeAndParse(
  mediaUrl: string,
  caption: string,
  deps: IntakeDeps,
): Promise<IntakeResult> {
  const transcript = deps.transcriber
    ? await deps.transcriber.transcribe(mediaUrl).catch(() => null)
    : null;
  if (!transcript) {
    const base = caption.trim() ? await parseText(caption, deps) : unidentified("");
    if (!base.question || caption.trim()) return base;
    return {
      ...base,
      question: {
        id: "q_type_it",
        text: "I could not play the voice note. Please type the part number, or send a photo.",
      },
    };
  }
  const r = await parseText(`${transcript} ${caption}`.trim(), deps);
  return { ...r, transcript };
}

/** Entry point for every channel. */
export async function intake(raw: RawInput, deps: IntakeDeps): Promise<IntakeResult> {
  if (raw.kind === "photo") return readPhoto(raw.mediaUrl!, raw.text ?? "", deps);
  if (raw.kind === "voice") return transcribeAndParse(raw.mediaUrl!, raw.text ?? "", deps);
  return parseText(raw.text ?? "", deps);
}

/** Choice number ("2"), choice label (or its prefix, e.g. "ZZ") or free text → the chosen label. */
function pickChoice(q: MissingQuestion, answer: string): string | undefined {
  const a = answer.trim();
  if (!q.choices) return undefined;
  const n = Number(a);
  if (Number.isInteger(n) && n >= 1 && n <= q.choices.length) return q.choices[n - 1];
  const up = a.toUpperCase();
  return q.choices.find(
    (c) =>
      c.toUpperCase() === up ||
      c.toUpperCase().startsWith(`${up}:`) ||
      c.toUpperCase().startsWith(`${up} `),
  );
}

/**
 * Apply the buyer's answer to the open question. The answer decides the part; quantity, urgency and
 * brand still come from the original message. Returns the new result, which may carry the next question.
 */
export async function resolveAnswer(
  q: MissingQuestion,
  answer: string,
  originalText: string,
  deps: IntakeDeps,
): Promise<IntakeResult> {
  const choice = pickChoice(q, answer);
  if (q.id === "q_part") return parseText(choice ?? answer, deps);
  const [, kind = "", base = ""] = /^q_([a-z]+)_?(.*)$/.exec(q.id) ?? [];
  const attempt = async (designationText: string): Promise<IntakeResult> => {
    const r = fromDesignation(deps.normaliser.parse(designationText), originalText, deps, "rules");
    return r ?? parseText(`${designationText} ${originalText}`.trim(), deps);
  };

  if (kind === "closure") {
    if (choice === NOT_SURE) {
      const r = await attempt(`${base} bearing`);
      return {
        ...r,
        question: {
          id: `q_photo_${base}`,
          text: `Send a photo of the side of the ${base} bearing where the number is printed.`,
        },
      };
    }
    const suffix = choice ? choice.split(":")[0]! : answer;
    return attempt(`${base} ${suffix === "Open" ? "OPEN" : suffix}`);
  }
  if (kind === "width") {
    const width = Number.parseFloat(choice ?? answer);
    if (!Number.isFinite(width)) {
      const r = await attempt(`oil seal ${base}`);
      return { ...r, question: measureQuestion("oil_seal", "No problem.") };
    }
    return attempt(`oil seal ${base}x${width}`);
  }
  const familyNoun =
    (kind === "designation" || kind === "measure") && base in NOUN ? NOUN[base as PartFamily] : "";
  const prefix = kind === "photo" ? base : "";
  return attempt(`${prefix} ${answer} ${familyNoun}`.replace(/\s+/g, " ").trim());
}
