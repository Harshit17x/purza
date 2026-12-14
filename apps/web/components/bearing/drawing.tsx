/** Vector elevation for browsers without a 3D context. */
export function AssemblyDrawing({ expanded, paused }: { expanded: boolean; paused: boolean }) {
  const teeth = Array.from({ length: 26 }, (_, i) =>
    [
      [0, 166],
      [0.15, 166],
      [0.26, 189],
      [0.65, 189],
      [0.78, 166],
    ]
      .map(([a, r]) => {
        const angle = (2 * Math.PI * (i + a!)) / 26;
        return [r! * Math.cos(angle), r! * Math.sin(angle)].map((n) => n.toFixed(2)).join(",");
      })
      .join(" "),
  ).join(" ");
  return (
    <svg
      className="drawing"
      viewBox="-235 -235 470 470"
      role="img"
      aria-label="Drive gear with a ball bearing"
    >
      <defs>
        <linearGradient id="steel" x2=".8" y2="1">
          {["#374f67", "#e6f2fc", "#7992ab", "#f4ffff", "#5b758c", "#b5d0e3", "#263d50"].map(
            (color, i) => (
              <stop key={i} offset={i / 6} stopColor={color} />
            ),
          )}
        </linearGradient>
        <radialGradient id="chrome" cx=".35" cy=".25" r=".77">
          {["white", "#a7bdcf", "#233a50", "#0d1a26", "#cbe7ff"].map((color, i) => (
            <stop key={i} offset={i / 4} stopColor={color} />
          ))}
        </radialGradient>
        <mask id="cut">
          <polygon fill="white" points={teeth} />
          <circle r="100" />
          {Array.from({ length: 10 }, (_, i) => (
            <circle key={i} transform={`rotate(${36 * i})`} cx="138" r="15" />
          ))}
        </mask>
      </defs>
      <g transform="rotate(-26) scale(.87 1)">
        <g style={{ transform: `translateX(${expanded ? 38 : 8}px)`, transition: "transform .5s" }}>
          <g
            style={{
              animation: "spin 55s linear infinite",
              animationPlayState: paused ? "paused" : "running",
            }}
          >
            {Array.from({ length: 18 }, (_, i) => (
              <polygon
                key={i}
                points={teeth}
                transform={`translate(${18 - i} 0)`}
                fill="url(#steel)"
                stroke="#273b51"
                strokeWidth=".4"
                mask="url(#cut)"
              />
            ))}
            <polygon
              points={teeth}
              stroke="#ecffff"
              strokeWidth="2"
              fill="url(#steel)"
              mask="url(#cut)"
            />
            {[121, 154, 158].map((r) => (
              <circle key={r} r={r} fill="none" stroke="#3d596e" strokeWidth="1.5" />
            ))}
          </g>
        </g>
        <g
          style={{ transform: `translateX(${expanded ? -36 : -8}px)`, transition: "transform .5s" }}
        >
          <circle r="78" fill="none" stroke="#102434" strokeWidth="78" />
          <circle r="94" fill="none" stroke="url(#steel)" strokeWidth="20" />
          <circle r="49" fill="none" stroke="url(#steel)" strokeWidth="18" />
          <circle r="71" fill="none" stroke="#dfa958" strokeWidth="5" />
          {Array.from({ length: 12 }, (_, i) => (
            <circle key={i} transform={`rotate(${30 * i})`} cx="71" r="14.2" fill="url(#chrome)" />
          ))}
          <g
            style={{
              transform: `translateX(${expanded ? -55 : 0}px)`,
              transition: "transform .5s",
            }}
          >
            <circle r="110" fill="none" stroke="#123647" strokeWidth="10" />
            <circle r="110" fill="none" stroke="#672aff" strokeWidth="5" />
          </g>
        </g>
      </g>
    </svg>
  );
}
