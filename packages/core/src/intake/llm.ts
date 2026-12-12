import { z } from "zod";
import { PartFamily } from "@purza/shared";

/**
 * Model-backed readers, behind interfaces so the engine runs (and tests run) without any API key.
 * Every model output is re-checked by the deterministic designation parser: a model may propose a
 * designation, it never picks a catalogue part on its own.
 */

/** What the text model extracts from a free-form message. */
export const TextExtraction = z.object({
  /** false for greetings, chit-chat and anything that is not asking for a part. */
  isPartRequest: z.boolean(),
  family: PartFamily.nullable(),
  /** Exactly as written in the message (e.g. "6205-2RS", "A38"); null when none is written. */
  designation: z.string().nullable(),
  /** Dimensions in mm in the order the message gives them, e.g. [25, 52, 15]; null when none. */
  dimsMm: z.array(z.number()).nullable(),
  qty: z.number().int().nullable(),
  brand: z.string().nullable(),
});
export type TextExtraction = z.infer<typeof TextExtraction>;

/** What the vision model reads off a photo of a part or nameplate. */
export const PhotoReading = z.object({
  /** Part numbers / designations printed and legible in the photo, verbatim. Empty when none is legible. */
  visibleCodes: z.array(z.string()),
  family: PartFamily.nullable(),
  /** Brand printed on the part, if legible. */
  brand: z.string().nullable(),
  /** Nameplate fields (make, model, kW, rpm…) when the photo shows a machine nameplate. */
  nameplate: z.record(z.string(), z.string()).nullable(),
});
export type PhotoReading = z.infer<typeof PhotoReading>;

export interface TextExtractor {
  readonly id: string;
  extract(text: string): Promise<TextExtraction | null>;
}
export interface PhotoReader {
  readonly id: string;
  read(mediaUrl: string): Promise<PhotoReading | null>;
}
export interface Transcriber {
  readonly id: string;
  /** Transcript, or null when transcription is unavailable. */
  transcribe(mediaUrl: string): Promise<string | null>;
}

/** Bump when a prompt changes, so cached answers from the old prompt are not reused. */
export const PROMPT_VERSION = "intake-v1";

export const TEXT_SYSTEM_PROMPT = `You read WhatsApp messages from maintenance staff at factories in Nagpur, India, who need a spare part, often because a production line has stopped. Messages mix English, Hindi, Marathi and Hinglish, with typos and shorthand.

Extract what part they are asking for.
- designation: copy the part number or size code exactly as it appears in the message (for example "6205 2rs", "A-38", "35x52x7"). If the message contains no part number, use null. Never invent, complete or correct a number that is not in the message.
- dimsMm: dimensions in millimetres only if the message states them, in the order given; otherwise null.
- family: one of the allowed values when the part type is clear from the message, otherwise null.
- qty: the quantity asked for, or null if not stated. "do" in Hindi means two.
- brand: a maker name if one is mentioned (SKF, FAG, NSK, NTN, Fenner, Gates, NOK…), otherwise null.
- isPartRequest: false for greetings, phone numbers, or messages that ask for no part.`;

export const PHOTO_SYSTEM_PROMPT = `You look at a photo sent by a factory maintenance person in India who needs a replacement spare part (bearing, V-belt, oil seal, sensor, valve, contactor) or who photographed a machine nameplate.

Report only what is printed and legible in the photo.
- visibleCodes: every part number or size code you can actually read, verbatim (for example "6205-2RSH", "A38", "TC 35x52x7"). If a character is unclear, leave that code out. If none is legible, return an empty list. Never guess a code from the part's shape or size.
- family: the part type if it is clear from the photo, otherwise null.
- brand: the maker name if printed and legible, otherwise null.
- nameplate: for a machine nameplate, the legible fields as key/value strings; otherwise null.`;

export interface Cache<T> {
  get(key: string): Promise<T | undefined>;
  set(key: string, value: T): Promise<void>;
}

/** In-process cache; the web app swaps in a file- or DB-backed one. */
export function memoryCache<T>(): Cache<T> {
  const m = new Map<string, T>();
  return { get: async (k) => m.get(k), set: async (k, v) => void m.set(k, v) };
}

export async function cacheKey(...parts: string[]): Promise<string> {
  const bytes = new TextEncoder().encode(parts.join("\u0000"));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Cache by hash of (prompt version, model, input). With `cacheOnly`, a miss returns null instead of
 * calling the model (demo mode: no network, no spend). A null answer is not cached.
 */
export function cachedExtractor(
  inner: TextExtractor,
  cache: Cache<TextExtraction>,
  opts: { cacheOnly?: boolean } = {},
): TextExtractor {
  return {
    id: inner.id,
    async extract(text) {
      const key = await cacheKey(PROMPT_VERSION, inner.id, "text", text.trim());
      const hit = await cache.get(key);
      if (hit) return hit;
      if (opts.cacheOnly) return null;
      const out = await inner.extract(text);
      if (out) await cache.set(key, out);
      return out;
    },
  };
}

export function cachedPhotoReader(
  inner: PhotoReader,
  cache: Cache<PhotoReading>,
  opts: { cacheOnly?: boolean } = {},
): PhotoReader {
  return {
    id: inner.id,
    async read(url) {
      const key = await cacheKey(PROMPT_VERSION, inner.id, "photo", url);
      const hit = await cache.get(key);
      if (hit) return hit;
      if (opts.cacheOnly) return null;
      const out = await inner.read(url);
      if (out) await cache.set(key, out);
      return out;
    },
  };
}

/** Stand-ins for tests and keyless runs. */
export const stubExtractor = (answers: Record<string, TextExtraction> = {}): TextExtractor => ({
  id: "stub",
  extract: async (text) => answers[text] ?? null,
});
export const stubPhotoReader = (answers: Record<string, PhotoReading> = {}): PhotoReader => ({
  id: "stub",
  read: async (url) => answers[url] ?? null,
});
export const stubTranscriber = (answers: Record<string, string> = {}): Transcriber => ({
  id: "stub",
  transcribe: async (url) => answers[url] ?? null,
});
