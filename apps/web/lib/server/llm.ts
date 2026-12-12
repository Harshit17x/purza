import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import {
  PHOTO_SYSTEM_PROMPT,
  PhotoReading,
  TEXT_SYSTEM_PROMPT,
  TextExtraction,
  type Cache,
  type PhotoReader,
  type TextExtractor,
} from "@purza/core";
import type { Sql } from "@/lib/db/client";

/**
 * Claude-backed readers for intake. Both return null on any failure (timeout, refusal, bad output)
 * so intake falls back to rules and a question; nothing here can block a request.
 */

const env = (k: string) => process.env[k]?.trim() || undefined;
export const llmEnabled = () => !!(env("ANTHROPIC_API_KEY") || env("ANTHROPIC_AUTH_TOKEN"));
export const cacheOnly = () => env("LLM_CACHE_ONLY") === "1";

let client: Anthropic | undefined;
const anthropic = () =>
  (client ??= new Anthropic({ timeout: Number(env("LLM_TIMEOUT_MS") ?? 8000), maxRetries: 1 }));

export function claudeTextExtractor(
  model = env("ANTHROPIC_MODEL_FAST") ?? "claude-haiku-5-5",
): TextExtractor {
  return {
    id: model,
    async extract(text) {
      const res = await anthropic().messages.parse({
        model,
        max_tokens: 1024,
        output_config: { effort: "low", format: zodOutputFormat(TextExtraction) },
        system: TEXT_SYSTEM_PROMPT,
        messages: [{ role: "user", content: text }],
      });
      if (res.stop_reason !== "end_turn" || !res.parsed_output) return null;
      return TextExtraction.parse(res.parsed_output);
    },
  };
}

export function claudePhotoReader(
  model = env("ANTHROPIC_MODEL_VISION") ?? "claude-sonnet-5-5",
): PhotoReader {
  return {
    id: model,
    async read(mediaUrl) {
      const res = await anthropic().messages.parse({
        model,
        max_tokens: 2048,
        output_config: { effort: "low", format: zodOutputFormat(PhotoReading) },
        system: PHOTO_SYSTEM_PROMPT,
        messages: [
          {
            role: "user",
            content: [
              { type: "image", source: { type: "url", url: mediaUrl } },
              { type: "text", text: "Read the part numbers and markings in this photo." },
            ],
          },
        ],
      });
      if (res.stop_reason !== "end_turn" || !res.parsed_output) return null;
      return PhotoReading.parse(res.parsed_output);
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
