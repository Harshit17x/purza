import { cn } from "@/lib/client/cn";

/**
 * A 3×5 pixel font for numerals, drawn as crisp SVG in the current colour. Clearer than any
 * webfont at display size, and unmistakably 8-bit. Unknown characters render as a gap.
 */
const GLYPHS: Record<string, string[]> = {
  "0": ["111", "101", "101", "101", "111"],
  "1": ["010", "110", "010", "010", "111"],
  "2": ["111", "001", "111", "100", "111"],
  "3": ["111", "001", "111", "001", "111"],
  "4": ["101", "101", "111", "001", "001"],
  "5": ["111", "100", "111", "001", "111"],
  "6": ["111", "100", "111", "101", "111"],
  "7": ["111", "001", "010", "010", "010"],
  "8": ["111", "101", "111", "101", "111"],
  "9": ["111", "101", "111", "001", "111"],
  "%": ["101", "001", "010", "100", "101"],
  ".": ["0", "0", "0", "0", "1"],
  ",": ["0", "0", "0", "1", "1"],
  ":": ["0", "1", "0", "1", "0"],
  "-": ["000", "000", "111", "000", "000"],
  " ": ["0", "0", "0", "0", "0"],
};

export function PixelNum({ text, className }: { text: string; className?: string }) {
  const rects: { x: number; y: number; w: number }[] = [];
  let x = 0;
  for (const ch of text) {
    const g = GLYPHS[ch] ?? GLYPHS[" "]!;
    g.forEach((row, y) => {
      let i = 0;
      while (i < row.length) {
        if (row[i] === "1") {
          let w = 1;
          while (row[i + w] === "1") w++;
          rects.push({ x: x + i, y, w });
          i += w;
        } else i++;
      }
    });
    x += g[0]!.length + 1;
  }
  const width = Math.max(1, x - 1);
  return (
    <svg
      viewBox={`0 0 ${width} 5`}
      className={cn("sprite inline-block h-[1em] w-auto align-baseline", className)}
      style={{ aspectRatio: `${width} / 5` }}
      role="img"
      aria-label={text}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill="currentColor" />
      ))}
    </svg>
  );
}
