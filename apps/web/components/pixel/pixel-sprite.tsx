"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/client/cn";
import { runs, type Colors, type Sprite } from "./sprites";

/**
 * Renders a pixel sprite as crisp SVG. Multi-frame sprites animate at `fps` while on screen, and
 * hold the first frame under reduced motion.
 */
export function PixelSprite({
  sprite,
  fps = 0,
  colors,
  className,
  title,
}: {
  sprite: Sprite;
  fps?: number;
  colors?: Colors;
  className?: string;
  title?: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [frame, setFrame] = useState(0);
  const count = sprite.frames.length;
  const rendered = useMemo(() => sprite.frames.map((f) => runs(f, colors)), [sprite, colors]);

  useEffect(() => {
    if (count < 2 || fps <= 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let id: number | undefined;
    const start = () => {
      if (id === undefined)
        id = window.setInterval(() => setFrame((f) => (f + 1) % count), 1000 / fps);
    };
    const stop = () => {
      if (id !== undefined) window.clearInterval(id);
      id = undefined;
    };
    const io = new IntersectionObserver(([e]) => (e?.isIntersecting ? start() : stop()));
    if (ref.current) io.observe(ref.current);
    return () => {
      io.disconnect();
      stop();
    };
  }, [count, fps]);

  const first = sprite.frames[0]!;
  const h = first.length;
  const w = Math.max(...first.map((r) => r.length));
  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${w} ${h}`}
      className={cn("sprite block", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {rendered[frame]!.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
      ))}
    </svg>
  );
}
