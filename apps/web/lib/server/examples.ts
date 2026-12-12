import { buildCatalog, buildNormaliser } from "@purza/core";

/**
 * Real messages from the golden set, with what the parser reads from them. Computed at build time
 * by the actual normaliser, so the landing page never shows an invented result.
 */
const MESSAGES = [
  "SKF 6205 2rs bearing 2 pcs line band hai Hingna",
  "६२०५ 2RS बेअरिंग पाहिजे",
  "Fenner A-38 belt 2 nos",
  "6205 bearing dono side seal",
  "35*52*7 oil seal",
  "62O5 2RS",
  "13x965 belt",
  "6205 bearing chahiye",
  "NTN 6205LLU",
  "v belt A section 38 inch",
  "oil seal 35x52",
  "६२०५ 2RS बेयरिंग चाहिए",
];

export interface ParsedExample {
  text: string;
  result: string;
  kind: "match" | "ask";
}

export function parsedExamples(): ParsedExample[] {
  const n = buildNormaliser(buildCatalog());
  return MESSAGES.map((text) => {
    const d = n.parse(text);
    if (d.kind === "match")
      return { text, result: n.part(d.partId)!.designation, kind: "match" as const };
    if (d.kind === "ask")
      return {
        text,
        result: d.base ? `${d.base} → asks 1 question` : "asks for the number",
        kind: "ask" as const,
      };
    throw new Error(`landing example no longer parses: ${text}`);
  });
}
