import { describe, expect, it } from "vitest";
import * as S from "../sprites";

const sprites = Object.entries(S).filter(
  (e): e is [string, S.Sprite] =>
    typeof e[1] === "object" && e[1] !== null && "frames" in (e[1] as object),
);

describe("pixel sprites", () => {
  it.each(sprites)("%s has rectangular frames of one size, using palette colours only", (_, s) => {
    const [first] = s.frames;
    const w = first![0]!.length;
    for (const frame of s.frames) {
      expect(frame.length).toBe(first!.length);
      for (const row of frame) {
        expect(row.length).toBe(w);
        for (const ch of row) expect(ch === "." || ch in S.PALETTE).toBe(true);
      }
    }
  });

  it("the generated bearing is symmetric in size and its frames differ", () => {
    const b = S.bearingSprite(25, 9, 6);
    expect(b.frames).toHaveLength(6);
    expect(b.frames[0]).toHaveLength(25);
    expect(b.frames[0]!.join("")).not.toBe(b.frames[1]!.join(""));
  });

  it("merges runs of one colour", () => {
    expect(S.runs(["kkk.o"])).toEqual([
      { x: 0, y: 0, w: 3, fill: S.PALETTE.k },
      { x: 4, y: 0, w: 1, fill: S.PALETTE.o },
    ]);
  });
});
