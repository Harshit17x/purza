/** Round SVG coordinates so server (Node) and browser trig agree during hydration. */
export const r2 = (n: number) => Math.round(n * 100) / 100;
