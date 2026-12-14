import {
  buildCanonicalMatcher,
  buildCatalog,
  buildNormaliser,
  cachedExtractor,
  cachedPhotoReader,
  type IntakeDeps,
  type Normaliser,
  type PhotoReading,
  type TextExtraction,
} from "@purza/core";
import type { Sql } from "@/lib/db/client";
import { trigramLookup } from "@/lib/db/match";
import { cacheOnly, dbCache, llmEnabled, photoReader, textExtractor, transcriber } from "./llm";

/**
 * The engine's long-lived pieces, built once per server process. The catalogue in code is the same
 * data the seed writes to the DB.
 */

let normaliser: Normaliser | undefined;
const catalog = () => buildCatalog();

export function getNormaliser(): Normaliser {
  return (normaliser ??= buildNormaliser(catalog()));
}

/**
 * Intake dependencies. The model is used when a key is set, or from the cache alone with
 * LLM_CACHE_ONLY=1; with neither, intake runs on rules only.
 */
export function intakeDeps(sql: Sql): IntakeDeps {
  const n = getNormaliser();
  const deps: IntakeDeps = {
    normaliser: n,
    canonical: buildCanonicalMatcher(catalog(), n, trigramLookup(sql)),
  };
  const only = cacheOnly();
  if (llmEnabled() || only) {
    const text = textExtractor();
    const photo = photoReader();
    deps.text = cachedExtractor(text, dbCache<TextExtraction>(sql, "text", text.id), {
      cacheOnly: only,
    });
    deps.photo = cachedPhotoReader(photo, dbCache<PhotoReading>(sql, "photo", photo.id), {
      cacheOnly: only,
    });
    if (llmEnabled()) deps.transcriber = transcriber();
  }
  return deps;
}
