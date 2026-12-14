/** Reusable geometric marks for the three part families and the network. */
export function Glyph({ kind = 0 }: { kind?: number }) {
  return (
    <svg aria-hidden className="glyph" viewBox="-50 -50 100 100" fill="currentColor">
      {kind === 0 ? (
        Array.from({ length: 8 }, (_, i) => (
          <rect key={i} width="16" height="45" x="-8" y="-46" transform={`rotate(${45 * i})`} />
        ))
      ) : kind === 1 ? (
        <g fill="none" stroke="currentColor" strokeWidth="6" transform="rotate(-36)">
          {[-27, -13.5, 0, 13.5, 27].map((x) => (
            <ellipse key={x} cx={x} rx="14" ry="39" />
          ))}
        </g>
      ) : kind === 2 ? (
        <g transform="rotate(12)">
          {[0, 90, 180, 270].map((a) => (
            <path key={a} d="M0 0V-47A47 47 0 0 1 47 0Q18 -15 0 0" transform={`rotate(${a})`} />
          ))}
        </g>
      ) : (
        <path d="M0-50Q3-3 50 0 3 3 0 50 -3 3-50 0-3-3 0-50" />
      )}
    </svg>
  );
}
export function Rosette() {
  return (
    <svg className="rosette" viewBox="0 0 600 600" aria-hidden>
      <g transform="translate(300 300)" className="petal-center">
        <g fill="currentColor">
          {Array.from({ length: 12 }, (_, i) => (
            <rect
              key={i}
              x="-66"
              y="-286"
              width="132"
              height="282"
              rx="66"
              transform={`rotate(${30 * i})`}
            />
          ))}
        </g>
        <circle r="226" fill="currentColor" />
        <g fill="none" stroke="var(--purple)" strokeWidth={3}>
          {Array.from({ length: 12 }, (_, i) => (
            <ellipse key={i} rx={220 - i * 2} ry={127 + i * 6} transform={`rotate(${i * 15})`} />
          ))}
        </g>
      </g>
    </svg>
  );
}
export function Burst() {
  const pts = Array.from({ length: 32 }, (_, i) => {
    const a = (i * Math.PI) / 16,
      r = i % 2 ? 63 : 79;
    return [Math.cos(a) * r, Math.sin(a) * r].map((n) => n.toFixed(2)).join(",");
  }).join(" ");
  return (
    <svg viewBox="-82 -82 164 164" aria-hidden className="burst">
      <polygon points={pts} fill="currentColor" />
      <g fill="#17141f">
        <ellipse cx="-15" cy="-11" rx="5.7" ry="16" />
        <ellipse cx="15" cy="-11" rx="5.7" ry="16" />
        <path
          d="M-33 10 C-23 41 23 41 33 10"
          stroke="#17141f"
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
        />
      </g>
    </svg>
  );
}
export function Ribbon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 155"
      aria-hidden
      className={"ribbon " + className}
      fill="none"
      stroke="currentColor"
      strokeWidth="3.5"
    >
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          d={`M-12 ${105 + i * 3}C46 ${116 + i * 3} 105 ${-20 + i * 1.6} 132 ${26 + i * 3.5} S83 ${165 - i * 2} 77 ${100 - i * 2} S165 ${50 + i * 4} 176 ${91 + i * 3} S239 ${102 + i * 5} 285 ${18 + i * 4}`}
        />
      ))}
    </svg>
  );
}
export function Underline() {
  return (
    <svg aria-hidden className="underline-art" viewBox="0 0 350 35" preserveAspectRatio="none">
      <path
        d="M6 24 Q151 -2 341 11 Q220 9 132 29"
        stroke="currentColor"
        strokeWidth="9"
        strokeLinecap="round"
        fill="none"
        pathLength="1"
      />
    </svg>
  );
}
