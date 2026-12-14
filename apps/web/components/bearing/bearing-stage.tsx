"use client";
import { useEffect, useRef, useState } from "react";
import { Burst, Rosette, Ribbon, Glyph } from "@/components/brand/graphics";
import { Layers, MousePointer2, Rotate3D, RotateCcw, Pause, Play } from "lucide-react";
import { useLocale } from "@/lib/client/locale-provider";
import type { createAssembly } from "./engine";
import { AssemblyDrawing } from "./drawing";
export function BearingStage() {
  const { locale } = useLocale(),
    lang = locale === "en" ? 0 : locale === "hi" ? 1 : 2;
  const canvas = useRef<HTMLCanvasElement>(null),
    pose = useRef({ x: 0.35, y: -0.49, explode: 0, paused: false });
  const [ready, show] = useState(false),
    [expanded, expand] = useState(false),
    [paused, pause] = useState(false);
  useEffect(() => {
    const c = canvas.current!;
    let closed = false,
      visible = false,
      frame = 0,
      spin = 0,
      prev = 0,
      amount = 0;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let engine: ReturnType<typeof createAssembly> | undefined;
    function draw(now: number) {
      if (!visible || !engine || closed) return;
      const dt = Math.min(0.04, (now - prev) / 1000);
      prev = now;
      const p = pose.current;
      if (!p.paused && !reduced.matches) spin += dt * 0.115;
      amount += (p.explode - amount) * (reduced.matches ? 1 : 1 - Math.exp(-dt * 6));
      engine.draw(p.x, p.y - amount * 0.34, spin, amount);
      if ((!p.paused && !reduced.matches) || Math.abs(amount - p.explode) > 0.001)
        frame = requestAnimationFrame(draw);
    }
    function redraw() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    }
    function resize() {
      engine?.resize(c.clientWidth, c.clientHeight);
      redraw();
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      if (!visible) return;
      if (engine) return redraw();
      void import("./engine")
        .then((mod) => {
          if (closed || engine || !c.getContext("webgl2", { alpha: true, antialias: true })) return;
          engine = mod.createAssembly(c);
          resize();
          show(true);
        })
        .catch(() => show(false));
    });
    observer.observe(c);
    const ro = new ResizeObserver(resize);
    ro.observe(c);
    c.addEventListener("change", redraw);
    reduced.addEventListener("change", redraw);
    return () => {
      closed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      ro.disconnect();
      engine?.dispose();
      c.removeEventListener("change", redraw);
      reduced.removeEventListener("change", redraw);
    };
  }, []);
  const refresh = () => canvas.current?.dispatchEvent(new Event("change"));
  function rotate(dx: number, dy: number) {
    pose.current.x = Math.min(1.3, Math.max(-1.3, pose.current.x + dy * 0.009));
    pose.current.y += dx * 0.009;
    refresh();
  }
  return (
    <div className="stage">
      <div className="kinetic" data-expanded={expanded} data-paused={paused}>
        <Rosette />
        <Ribbon />
        <Glyph kind={3} />
        <Burst />
      </div>
      {!ready && <AssemblyDrawing expanded={expanded} paused={paused} />}
      <canvas
        ref={canvas}
        className="machine"
        tabIndex={ready ? 0 : -1}
        aria-label="Gear and bearing assembly. Drag or use arrow keys to rotate."
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) rotate(e.movementX, e.movementY);
        }}
        onKeyDown={(e) => {
          if (e.key.startsWith("Arrow")) {
            e.preventDefault();
            rotate(
              e.key === "ArrowRight" ? 12 : e.key === "ArrowLeft" ? -12 : 0,
              e.key === "ArrowUp" ? -12 : e.key === "ArrowDown" ? 12 : 0,
            );
          }
        }}
      />
      <div className="part-tag" key={String(expanded)}>
        <MousePointer2 size={36} strokeWidth={1.6} fill="currentColor" />
        {expanded ? ["Ball bearing", "बॉल बेयरिंग", "बॉल बेअरिंग"][lang] : "6205-2RS"}
      </div>
      <div className="assembly-tools">
        {ready && (
          <span>
            <Rotate3D size={17} />
            {["Drag to rotate", "घुमाएँ", "फिरवा"][lang]}
          </span>
        )}
        <button
          aria-pressed={expanded}
          onClick={() => {
            pose.current.explode = expanded ? 0 : 1;
            expand(!expanded);
            refresh();
          }}
        >
          <Layers size={16} />
          {(expanded ? ["Assemble", "जोड़ें", "जोडा"] : ["Explode view", "अलग देखें", "भाग पाहा"])[lang]}
        </button>
        <button
          title={paused ? "Resume rotation" : "Pause rotation"}
          aria-label={paused ? "Resume rotation" : "Pause rotation"}
          onClick={() => {
            pose.current.paused = !paused;
            pause(!paused);
            refresh();
          }}
        >
          {paused ? <Play size={15} /> : <Pause size={15} />}
        </button>
        {ready && (
          <button
            aria-label="Reset view"
            title="Reset view"
            onClick={() => {
              Object.assign(pose.current, { x: 0.35, y: -0.49, explode: 0 });
              expand(false);
              refresh();
            }}
          >
            <RotateCcw size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
