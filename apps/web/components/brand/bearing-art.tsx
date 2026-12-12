import { cn } from "@/lib/client/cn";
import { r2 } from "@/lib/client/round";

/**
 * The hero illustration: a ball bearing drawn in SVG. The ball set and cage turn one way, the inner
 * race the other. Pure CSS animation (paused under reduced motion by the global rule).
 */
export function BearingArt({
  className,
  label = "6205-2RS · 25×52×15 mm · PURZA · ",
}: {
  className?: string;
  label?: string;
}) {
  const balls = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2;
    return { x: r2(200 + Math.cos(a) * 123), y: r2(200 + Math.sin(a) * 123) };
  });
  const spin = { transformOrigin: "200px 200px" } as const;
  return (
    <svg
      viewBox="0 0 400 400"
      className={cn("overflow-visible", className)}
      role="img"
      aria-label="A ball bearing, turning"
    >
      <defs>
        <path id="race-text" d="M200,200 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" />
        <radialGradient id="ball-shine" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="35%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* outer race */}
      <circle
        cx="200"
        cy="200"
        r="184"
        fill="var(--color-orange)"
        stroke="var(--color-ink)"
        strokeWidth="6"
      />
      <circle
        cx="200"
        cy="200"
        r="166"
        fill="none"
        stroke="var(--color-ink)"
        strokeWidth="2"
        strokeDasharray="2 10"
        opacity="0.5"
      />
      <circle
        cx="200"
        cy="200"
        r="150"
        fill="var(--color-paper)"
        stroke="var(--color-ink)"
        strokeWidth="6"
      />
      {/* cage + balls */}
      <g className="animate-spin-slow" style={spin}>
        <circle
          cx="200"
          cy="200"
          r="123"
          fill="none"
          stroke="var(--color-violet)"
          strokeWidth="14"
          strokeDasharray="22 21"
        />
        {balls.map((b, i) => (
          <g key={i}>
            <circle cx={b.x} cy={b.y} r="22" fill="var(--color-ink)" />
            <circle cx={b.x} cy={b.y} r="22" fill="url(#ball-shine)" />
          </g>
        ))}
      </g>
      {/* inner race with the designation running round it */}
      <g className="animate-spin-rev" style={spin}>
        <circle
          cx="200"
          cy="200"
          r="98"
          fill="var(--color-lime)"
          stroke="var(--color-ink)"
          strokeWidth="6"
        />
        <text
          fontFamily="var(--font-mono)"
          fontSize="13"
          fontWeight="600"
          letterSpacing="2"
          fill="var(--color-ink)"
        >
          <textPath href="#race-text">{label.repeat(2)}</textPath>
        </text>
        <circle
          cx="200"
          cy="200"
          r="58"
          fill="var(--color-paper)"
          stroke="var(--color-ink)"
          strokeWidth="6"
        />
      </g>
      <circle cx="200" cy="200" r="16" fill="var(--color-ink)" />
    </svg>
  );
}
