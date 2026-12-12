/**
 * Pixel sprites as text grids. One character per pixel; "." is transparent. Colours come from
 * PALETTE and can be overridden per use (e.g. a pin in mint instead of pink).
 */

export const PALETTE = {
  k: "#0a0720", // outline
  n: "#221a57", // night surface
  N: "#30257a",
  o: "#ff7a1a", // Nagpur orange
  O: "#c44d00",
  p: "#ff2e93", // magenta
  y: "#ffd60a", // sodium yellow
  Y: "#b38f00",
  m: "#2dffb3", // mint
  M: "#00b37a",
  s: "#4cc9ff", // sky
  w: "#fff4e6", // cream
  g: "#bdb5e6",
  G: "#6b62a8",
  r: "#ff3b3b",
} as const;

export type PaletteKey = keyof typeof PALETTE;
export type Frame = readonly string[];
export interface Sprite {
  frames: readonly Frame[];
}

export type Colors = Partial<Record<PaletteKey, string>>;

/** Merge horizontal runs of one colour into a single rect: far fewer DOM nodes than one per pixel. */
export function runs(frame: Frame, colors: Colors = {}) {
  const out: { x: number; y: number; w: number; fill: string }[] = [];
  frame.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x] as PaletteKey | ".";
      let w = 1;
      while (row[x + w] === ch) w++;
      if (ch !== ".") out.push({ x, y, w, fill: colors[ch] ?? PALETTE[ch] });
      x += w;
    }
  });
  return out;
}

const one = (...rows: string[]): Sprite => ({ frames: [rows] });

const TOOTH = ["k.....", "kk....", "kok...", "koOk..", "koOOk.", "koOOOk"];
const CHIMNEY = ["kkk", "kpk", "kwk", "kpk", "kwk", "kpk", "kwk", "kpk", "kwk", "kpk"];

function factoryFrame(windows: string): Frame {
  const rows: string[] = [];
  for (let r = 0; r < 10; r++) {
    const roof = r < 4 ? ".".repeat(18) : TOOTH[r - 4]!.repeat(3);
    rows.push(`${roof}.${CHIMNEY[r]}..`);
  }
  const win = (lit: string) =>
    "k" + [...lit].map((c) => (c === "1" ? "nyyn" : "nGGn")).join("") + "nkkkkn" + "k";
  rows.push("k".repeat(24));
  rows.push(`k${"n".repeat(22)}k`);
  rows.push(win(windows));
  rows.push(win(windows).replace("nkkkkn", "nkGGkn"));
  rows.push(`k${"n".repeat(16)}nkGGknk`);
  rows.push("k".repeat(24));
  return rows;
}

/** Sawtooth-roof factory with a striped chimney; windows flicker between frames. */
export const FACTORY: Sprite = {
  frames: [factoryFrame("1111"), factoryFrame("1101"), factoryFrame("1111"), factoryFrame("0111")],
};

/** Dealer or repair shop with a striped awning. */
export const SHOP = one(
  "..kkkkkkkkkkkk..",
  ".kpwpwpwpwpwpwk.",
  "kpwpwpwpwpwpwpwk",
  "kkkkkkkkkkkkkkkk",
  ".knnnnnnnnnnnnk.",
  ".knyyyynnkkkknk.",
  ".knyyyynnkmmknk.",
  ".knyyyynnkmmknk.",
  ".knnnnnnnkmmknk.",
  ".kkkkkkkkkkkkkk.",
);

/** Line-down beacon. Animate with the `animate-beacon` class. */
export const BEACON = one(
  "....kkkk....",
  "...krrrrk...",
  "..krwrrrrk..",
  "..krwrrrrk..",
  "..krrrrrrk..",
  ".kkkkkkkkkk.",
  ".kggggggggk.",
  "kkkkkkkkkkkk",
);

export const PIN = one(
  "..kkkkk..",
  ".kpppppk.",
  "kppkkkppk",
  "kppkwkppk",
  "kppkkkppk",
  ".kpppppk.",
  ".kpppppk.",
  "..kpppk..",
  "..kpppk..",
  "...kpk...",
  "...kpk...",
  "....k....",
);

export const STAR = one("..y..", ".yyy.", "yyyyy", ".yyy.", ".y.y.");

export const PARCEL = one(
  "kkkkkkkkkk",
  "koooyyoook",
  "koooyyoook",
  "kkkkkkkkkk",
  "kOOOyyOOOk",
  "kOOOyyOOOk",
  "kOOOyyOOOk",
  "kOOOOOOOOk",
  "kkkkkkkkkk",
);

const SCOOTER_TOP = [
  ".........kkk........",
  "........kpppk.......",
  "........kppwwk......",
  "kkkkkk...kkk........",
  "kyyyyk..kmmmk.......",
  "kyOOyk.kmmmmmk..kk..",
  "kyyyyk.kmmmmkk.k....",
  "kkkkkkkkkmmk..kk....",
  ".kooooooooooooook...",
  "..kooooooooooook....",
];
/** Delivery rider. Two frames turn the wheels. */
export const SCOOTER: Sprite = {
  frames: [
    [
      ...SCOOTER_TOP,
      ".kkk.........kkk....",
      "kgwgk.......kgwgk...",
      "kwgwk.......kwgwk...",
      ".kkk.........kkk....",
    ],
    [
      ...SCOOTER_TOP,
      ".kkk.........kkk....",
      "kwgwk.......kwgwk...",
      "kgwgk.......kgwgk...",
      ".kkk.........kkk....",
    ],
  ],
};

export const PHONE = one(
  ".kkkkkkkk.",
  "kGGGkkGGGk",
  "kGnnnnnnGk",
  "kGnwwwnnGk",
  "kGnnnnnnGk",
  "kGnnnmmnGk",
  "kGnnnnnnGk",
  "kGnwwnnnGk",
  "kGnnnnnnGk",
  "kGnnmmmnGk",
  "kGnnnnnnGk",
  "kGGGGGGGGk",
  "kGGGkkGGGk",
  ".kkkkkkkk.",
);

export const SMOKE = one(".gg.", "gggg", "gggg", ".gg.");

/**
 * A ball bearing, computed pixel by pixel: outer ring, a cage with nine balls, inner race and bore.
 * Frames step the balls around by a fraction of the ball pitch so the loop is seamless.
 */
export function bearingSprite(size = 25, balls = 9, frames = 6): Sprite {
  const c = (size - 1) / 2;
  const R = size / 2;
  const ringIn = R * 0.8;
  const trackIn = R * 0.46;
  const pitchR = (ringIn + trackIn) / 2;
  const ballR = (ringIn - trackIn) / 2 - 0.15;
  const boreR = R * 0.22;
  const out: Frame[] = [];
  for (let f = 0; f < frames; f++) {
    const phase = (f / frames) * ((Math.PI * 2) / balls);
    const centres = Array.from({ length: balls }, (_, i) => {
      const a = phase + (i / balls) * Math.PI * 2;
      return [round2(c + Math.cos(a) * pitchR), round2(c + Math.sin(a) * pitchR)] as const;
    });
    const rows: string[] = [];
    for (let y = 0; y < size; y++) {
      let row = "";
      for (let x = 0; x < size; x++) {
        const d = Math.hypot(x - c, y - c);
        let ch = ".";
        if (d <= R) {
          if (d > R - 1.1) ch = "k";
          else if (d > ringIn + 0.6) ch = x + y < size - 2 ? "o" : "O";
          else if (d > ringIn - 0.4) ch = "k";
          else if (d > trackIn) {
            ch = "n";
            for (const [bx, by] of centres) {
              const bd = Math.hypot(x - bx, y - by);
              if (bd <= ballR) {
                ch = bd < ballR * 0.45 && x <= bx && y <= by ? "w" : "g";
                break;
              }
              if (bd <= ballR + 0.7) ch = "k";
            }
            if (ch === "n" && Math.abs(d - pitchR) < 0.5) ch = "p";
          } else if (d > trackIn - 1) ch = "k";
          else if (d > boreR + 0.8) ch = x + y < size - 3 ? "y" : "Y";
          else if (d > boreR) ch = "k";
          else ch = "n";
        }
        row += ch;
      }
      rows.push(row);
    }
    out.push(rows);
  }
  return { frames: out };
}

/** Round to 2 decimals so the server (Node) and the browser compute identical pixels. */
const round2 = (n: number) => Math.round(n * 100) / 100;

export const BEARING = bearingSprite();
export const BEARING_SMALL = bearingSprite(15, 7, 4);
