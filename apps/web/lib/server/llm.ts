import {
  REGISTER_SYSTEM_PROMPT,
  RegisterReading,
  PHOTO_SYSTEM_PROMPT,
  PhotoReading,
  TEXT_SYSTEM_PROMPT,
  TextExtraction,
  type Cache,
  type PhotoReader,
  type TextExtractor,
  type Transcriber,
} from "@purza/core";
import { z } from "zod";
import type { Sql } from "@/lib/db/client";
import { downloadFile } from "./telegram/api";

/**
 * Optional model-backed readers on the Google Gemini API free tier (get a key at
 * https://aistudio.google.com/apikey, no card needed). Every reader returns null on any failure
 * (no key, timeout, quota, bad output), so intake falls back to rules and a question: the app works,
 * and costs nothing, with no key at all.
 */

const env = (k: string) => process.env[k]?.trim() || undefined;
export const llmEnabled = () => !!env("GEMINI_API_KEY");
export const cacheOnly = () => env("LLM_CACHE_ONLY") === "1";
const model = () => env("GEMINI_MODEL") ?? "gemini-3.5-flash-lite";
const timeoutMs = () => Number(env("LLM_TIMEOUT_MS") ?? 15000);
const MAX_MEDIA_BYTES = 15 * 1024 * 1024;

type Part = { text: string } | { inline_data: { mime_type: string; data: string } };

/** One generateContent call. With a schema, the answer is JSON checked against it. */
async function generate(system: string, parts: Part[], schema?: z.ZodType): Promise<string | null> {
  const key = env("GEMINI_API_KEY");
  if (!key) return null;
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model()}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      signal: AbortSignal.timeout(timeoutMs()),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0,
          ...(schema
            ? { responseMimeType: "application/json", responseJsonSchema: z.toJSONSchema(schema) }
            : {}),
        },
      }),
    },
  );
  if (!res.ok) {
    console.error(`gemini ${res.status}`, (await res.text()).slice(0, 300));
    return null;
  }
  const body = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  };
  const c = body.candidates?.[0];
  if (c?.finishReason && c.finishReason !== "STOP") return null;
  return c?.content?.parts?.map((p) => p.text ?? "").join("") || null;
}

async function json<T>(system: string, parts: Part[], schema: z.ZodType<T>): Promise<T | null> {
  try {
    const out = await generate(system, parts, schema);
    return out ? schema.parse(JSON.parse(out)) : null;
  } catch (err) {
    console.error("gemini read failed", err);
    return null;
  }
}

/** Downloads media (photo or voice note) for inline upload. */
async function inline(mediaUrl: string): Promise<Part | null> {
  // Uploaded straight to our API (register photos): already in memory.
  const data = /^data:([\w/+.-]+);base64,(.+)$/.exec(mediaUrl);
  if (data) return { inline_data: { mime_type: data[1]!, data: data[2]! } };
  // Telegram media: fetched with the bot token on the server only.
  if (mediaUrl.startsWith("tg://file/")) {
    const file = await downloadFile(mediaUrl.slice("tg://file/".length));
    if (!file || file.bytes.length > MAX_MEDIA_BYTES) return null;
    return { inline_data: { mime_type: file.mime, data: file.bytes.toString("base64") } };
  }
  const res = await fetch(mediaUrl, { signal: AbortSignal.timeout(timeoutMs()) });
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_MEDIA_BYTES) return null;
  const mime = res.headers.get("content-type")?.split(";")[0] ?? "application/octet-stream";
  return { inline_data: { mime_type: mime, data: buf.toString("base64") } };
}

export function textExtractor(): TextExtractor {
  return {
    id: model(),
    extract: (text) => json(TEXT_SYSTEM_PROMPT, [{ text }], TextExtraction),
  };
}

export function photoReader(): PhotoReader {
  return {
    id: model(),
    async read(mediaUrl) {
      const media = await inline(mediaUrl).catch(() => null);
      if (!media) return null;
      return json(
        PHOTO_SYSTEM_PROMPT,
        [media, { text: "Read the part numbers and markings in this photo." }],
        PhotoReading,
      );
    },
  };
}

/** Photo of a handwritten stock register → rows. null when no key is set. */
export function registerReader(): {
  read(mediaUrl: string): Promise<RegisterReading | null>;
} | null {
  if (!llmEnabled()) return null;
  return {
    async read(mediaUrl) {
      const media = await inline(mediaUrl).catch(() => null);
      if (!media) return null;
      return json(
        REGISTER_SYSTEM_PROMPT,
        [media, { text: "Read every stock line in this register." }],
        RegisterReading,
      );
    },
  };
}

/** Voice notes in Hindi, Marathi or English → a plain transcript. */
export function transcriber(): Transcriber {
  return {
    id: model(),
    async transcribe(mediaUrl) {
      try {
        const media = await inline(mediaUrl);
        if (!media) return null;
        return await generate(
          "Transcribe this voice note from a factory maintenance worker exactly as spoken. Keep part numbers and numbers as digits. Output only the transcript.",
          [media],
        );
      } catch (err) {
        console.error("gemini transcribe failed", err);
        return null;
      }
    },
  };
}

/** llm_cache table as a Cache. Writes are best-effort: a failed write never fails the request. */
export function dbCache<T>(sql: Sql, kind: "text" | "photo", model: string): Cache<T> {
  return {
    async get(key) {
      const [row] = await sql`select value from llm_cache where key = ${key}`;
      return row?.value as T | undefined;
    },
    async set(key, value) {
      await sql`
        insert into llm_cache (key, kind, model, value) values (${key}, ${kind}, ${model}, ${sql.json(value as never)})
        on conflict (key) do nothing`.catch((err) => console.error("llm_cache write failed", err));
    },
  };
}
