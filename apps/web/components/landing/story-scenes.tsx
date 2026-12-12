"use client";

import { useRef } from "react";
import { PixelSprite } from "@/components/pixel/pixel-sprite";
import { FACTORY, PARCEL, PIN, SCOOTER, SHOP, STAR } from "@/components/pixel/sprites";
import { cn } from "@/lib/client/cn";
import { PixelNum } from "@/components/pixel/pixel-num";
import { gsap, MOTION_OK, useGSAP } from "@/lib/client/gsap";

type Q = (sel: string) => Element[];

/**
 * A looping scene timeline that plays only while the scene is on screen (IntersectionObserver also
 * sees elements moved by the horizontal scroll). The DOM's resting state is the scene's final
 * frame, so reduced motion shows a complete picture; timelines animate *from* earlier states.
 */
function useScene(build: (tl: gsap.core.Timeline, q: Q) => void) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const q = gsap.utils.selector(ref) as Q;
        const tl = gsap.timeline({ repeat: -1, repeatDelay: 1.4, paused: true });
        build(tl, q);
        const io = new IntersectionObserver(([e]) => (e?.isIntersecting ? tl.play() : tl.pause()), {
          threshold: 0.35,
        });
        if (ref.current) io.observe(ref.current);
        return () => io.disconnect();
      });
    },
    { scope: ref },
  );
  return ref;
}

const POP = { scale: 0, autoAlpha: 0, duration: 0.3, ease: "steps(4)" };

function Frame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("px-grid relative h-full min-h-64 overflow-hidden bg-night p-5", className)}>
      {children}
    </div>
  );
}

export function MessageScene() {
  const ref = useScene((tl, q) => {
    tl.from(q("[data-b1]"), { ...POP, transformOrigin: "100% 100%" })
      .set(q("[data-dots]"), { autoAlpha: 1 })
      .from(q("[data-dots] span"), {
        autoAlpha: 0,
        duration: 0.15,
        stagger: 0.15,
        ease: "steps(1)",
      })
      .to(q("[data-dots]"), { autoAlpha: 0, duration: 0.1 })
      .from(q("[data-b2]"), { ...POP, transformOrigin: "100% 100%" })
      .from(q("[data-bar]"), {
        scaleY: 0.15,
        duration: 0.25,
        ease: "steps(3)",
        stagger: { each: 0.04, repeat: 3, yoyo: true },
      })
      .from(q("[data-b3]"), { ...POP, transformOrigin: "100% 100%" });
  });
  return (
    <div ref={ref} className="h-full">
      <Frame className="flex flex-col items-end justify-end gap-3">
        <div data-b1 className="max-w-[85%] bg-mint px-3 py-2 text-ink">
          SKF 6205 2rs bearing 2 pcs, line band hai 🙏
        </div>
        <div data-dots className="pixel flex gap-1 text-2xl text-muted opacity-0">
          <span>■</span>
          <span>■</span>
          <span>■</span>
        </div>
        <div data-b2 className="flex items-center gap-2 bg-mint px-3 py-2.5">
          <span className="pixel text-ink">▶</span>
          {[6, 12, 8, 16, 10, 14, 7, 12, 5].map((h, i) => (
            <span
              key={i}
              data-bar
              className="w-1.5 origin-bottom bg-night"
              style={{ height: h * 1.5 }}
            />
          ))}
          <span className="code ml-1 text-sm text-ink">0:07</span>
        </div>
        <div data-b3 className="flex items-center gap-2 bg-mint p-2 text-ink">
          <div className="grid h-12 w-12 place-items-center bg-night-3">
            <PixelSprite sprite={STAR} className="h-6 w-6" />
          </div>
          <span className="pixel text-sm">photo.jpg</span>
        </div>
      </Frame>
    </div>
  );
}

export function UnderstandScene() {
  const ref = useScene((tl, q) => {
    tl.from(q("[data-tok]"), {
      backgroundColor: "transparent",
      // Tokens start in body text colour, whichever theme is on.
      color: getComputedStyle(document.documentElement).getPropertyValue("--color-cream").trim(),
      duration: 0.2,
      ease: "steps(2)",
      stagger: 0.35,
    }).from(q("[data-slot]"), { ...POP, stagger: 0.18 }, "-=0.6");
  });
  const tok = "px-1 text-ink";
  return (
    <div ref={ref} className="h-full">
      <Frame className="flex flex-col justify-center gap-6">
        <p className="text-lg leading-loose text-cream">
          “SKF{" "}
          <span data-tok className={cn(tok, "bg-orange")}>
            6205
          </span>{" "}
          <span data-tok className={cn(tok, "bg-pink")}>
            2rs
          </span>{" "}
          bearing{" "}
          <span data-tok className={cn(tok, "bg-sun")}>
            2 pcs
          </span>
          ,{" "}
          <span data-tok className={cn(tok, "bg-mint")}>
            line band
          </span>{" "}
          hai”
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ["PART", "6205", "bg-orange"],
            ["SEAL", "2RS", "bg-pink"],
            ["QTY", "× 2", "bg-sun"],
            ["URGENT", "LINE DOWN", "bg-mint"],
          ].map(([k, v, c]) => (
            <div key={k} data-slot className={cn("px-2 py-1.5 text-ink", c)}>
              <p className="pixel text-[0.65rem] opacity-70">{k}</p>
              <p className="code">{v}</p>
            </div>
          ))}
        </div>
      </Frame>
    </div>
  );
}

const VARIANTS = [
  { t: "6205 2RS", x: -120, y: -70 },
  { t: "6205-2RS1", x: 120, y: -70 },
  { t: "6205 DDU", x: -120, y: 70 },
  { t: "6205LLU", x: 120, y: 70 },
];
export function NormaliseScene() {
  const ref = useScene((tl, q) => {
    tl.from(q("[data-v]"), {
      x: (i) => VARIANTS[i]!.x,
      y: (i) => VARIANTS[i]!.y,
      autoAlpha: 1,
      duration: 0.6,
      ease: "steps(6)",
      stagger: 0.1,
      delay: 0.4,
    })
      .from(q("[data-one]"), { scale: 0, duration: 0.35, ease: "steps(5)" }, "-=0.1")
      .from(
        q("[data-flash]"),
        { autoAlpha: 0.9, scale: 0.4, duration: 0.5, ease: "steps(5)" },
        "<",
      );
  });
  return (
    <div ref={ref} className="h-full">
      <Frame className="grid place-items-center">
        {VARIANTS.map((v) => (
          <span
            key={v.t}
            data-v
            className="code invisible absolute bg-night-3 px-2 py-1 text-cream"
          >
            {v.t}
          </span>
        ))}
        <span data-flash aria-hidden className="invisible absolute h-40 w-40 bg-sun/40" />
        <span
          data-one
          className="code relative bg-orange px-5 py-3 text-3xl text-ink shadow-[0_0_30px_#ff7a1a]"
        >
          6205-2RS
        </span>
      </Frame>
    </div>
  );
}

const PINS = [
  { x: 28, y: 30, p: 71, c: "#2dffb3" },
  { x: 62, y: 38, p: 94, c: "#2dffb3" },
  { x: 20, y: 66, p: 35, c: "#4cc9ff" },
  { x: 74, y: 70, p: 65, c: "#ff7a1a" },
];
export function FindScene() {
  const ref = useScene((tl, q) => {
    tl.from(q("[data-ring]"), {
      scale: 0,
      autoAlpha: 1,
      duration: 0.8,
      ease: "steps(8)",
      stagger: 0.25,
    })
      .from(
        q("[data-pin]"),
        { y: -40, autoAlpha: 0, duration: 0.3, ease: "steps(4)", stagger: 0.15 },
        "-=0.6",
      )
      .from(q("[data-pct]"), { autoAlpha: 0, duration: 0.1, stagger: 0.15 });
  });
  return (
    <div ref={ref} className="h-full">
      <Frame>
        {[90, 62, 34].map((s) => (
          <span
            key={s}
            data-ring
            className="absolute top-1/2 left-1/2 aspect-square -translate-x-1/2 -translate-y-1/2 border-4 border-dashed border-sky/50"
            style={{ width: `${s}%` }}
          />
        ))}
        <span className="absolute top-1/2 left-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 animate-blink bg-red" />
        {PINS.map((p) => (
          <div
            key={p.x}
            data-pin
            className="absolute w-6"
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
          >
            <PixelSprite sprite={PIN} colors={{ p: p.c }} />
            <span
              data-pct
              className="code absolute top-0 left-8 px-1.5 text-sm text-ink"
              style={{ background: p.c }}
            >
              {p.p}%
            </span>
          </div>
        ))}
      </Frame>
    </div>
  );
}

const SHOPS = [
  { x: 8, y: 12, ok: true },
  { x: 70, y: 8, ok: false },
  { x: 80, y: 52, ok: true },
  { x: 62, y: 76, ok: false },
  { x: 6, y: 70, ok: true },
  { x: 36, y: 6, ok: false },
];
export function AskScene() {
  const ref = useScene((tl, q) => {
    tl.from(q("[data-ping]"), {
      scale: 0,
      autoAlpha: 1,
      duration: 0.5,
      ease: "steps(5)",
      stagger: 0.06,
    }).from(q("[data-reply]"), { ...POP, stagger: 0.2 });
  });
  return (
    <div ref={ref} className="h-full">
      <Frame>
        <span className="code absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2 bg-orange px-3 py-2 text-ink">
          6205-2RS?
        </span>
        {SHOPS.map((s, i) => (
          <div key={i} className="absolute w-[18%]" style={{ left: `${s.x}%`, top: `${s.y}%` }}>
            <span data-ping className="invisible absolute -inset-2 border-4 border-sun" />
            <PixelSprite sprite={SHOP} />
            <span
              data-reply
              className={cn(
                "pixel absolute -top-4 -right-3 px-1.5 text-sm font-bold text-ink",
                s.ok ? "bg-mint" : "bg-pink",
              )}
            >
              {s.ok ? "✓ HAVE" : "✗"}
            </span>
          </div>
        ))}
      </Frame>
    </div>
  );
}

const OFFERS = [
  { name: "SKF 6205-2RS", meta: "25 min · ₹420", score: 84, from: 2, c: "bg-mint" },
  { name: "NBC 6205-2RS", meta: "40 min · ₹390", score: 66, from: 0, c: "bg-night-3 text-cream" },
  { name: "6205-ZZ", meta: "15 min · substitute", score: 62, from: 1, c: "bg-night-3 text-cream" },
];
export function RankScene() {
  const ref = useScene((tl, q) => {
    tl.from(q("[data-offer]"), {
      autoAlpha: 0,
      x: 40,
      duration: 0.25,
      ease: "steps(3)",
      stagger: 0.15,
    })
      .from(q("[data-offer]"), {
        y: (i) => (OFFERS[i]!.from - i) * 64,
        duration: 0.6,
        ease: "steps(6)",
        delay: 0.6,
      })
      .from(q("[data-crown]"), { ...POP });
  });
  return (
    <div ref={ref} className="h-full">
      <Frame className="flex flex-col justify-center gap-3">
        {OFFERS.map((o, i) => (
          <div
            key={o.name}
            data-offer
            className={cn(
              "relative flex h-[52px] items-center justify-between px-4",
              o.c,
              i === 0 && "text-ink",
            )}
          >
            {i === 0 && (
              <div data-crown className="absolute -top-4 -left-3 w-7">
                <PixelSprite sprite={STAR} />
              </div>
            )}
            <span className="code">{o.name}</span>
            <span className="text-sm opacity-80">{o.meta}</span>
            <PixelNum text={String(o.score)} className="text-2xl" />
          </div>
        ))}
      </Frame>
    </div>
  );
}

export function DeliverScene() {
  const ref = useScene((tl, q) => {
    tl.from(q("[data-rider]"), { left: "0%", duration: 2.2, ease: "steps(22)" })
      .from(q("[data-otp] span"), {
        autoAlpha: 0,
        y: -16,
        duration: 0.15,
        ease: "steps(2)",
        stagger: 0.18,
      })
      .from(q("[data-done]"), {
        scale: 2.4,
        autoAlpha: 0,
        rotate: -20,
        duration: 0.3,
        ease: "steps(4)",
      });
  });
  return (
    <div ref={ref} className="h-full">
      <Frame className="flex flex-col justify-end">
        <div className="absolute top-5 right-5 flex flex-col items-end gap-2">
          <p data-otp className="code flex gap-1.5 text-3xl text-sun">
            {"4821".split("").map((d, i) => (
              <span key={i} className="bg-night-3 px-2">
                {d}
              </span>
            ))}
          </p>
          <span
            data-done
            className="pixel glow-mint border-4 border-mint px-3 py-1 text-xl font-bold text-mint"
          >
            DELIVERED
          </span>
        </div>
        <div className="relative mb-2 flex items-end justify-between">
          <div className="w-[22%]">
            <PixelSprite sprite={SHOP} />
          </div>
          <div className="w-[34%]">
            <PixelSprite sprite={FACTORY} fps={2} />
          </div>
        </div>
        <div className="relative h-10 bg-night-3">
          <div className="absolute inset-x-0 top-1/2 h-1 bg-[repeating-linear-gradient(90deg,var(--color-sun)_0_12px,transparent_12px_24px)]" />
          <div data-rider className="absolute bottom-1 left-[58%] w-[18%]">
            <div className="absolute -top-5 left-[6%] w-[28%]">
              <PixelSprite sprite={PARCEL} />
            </div>
            <PixelSprite sprite={SCOOTER} fps={8} />
          </div>
        </div>
      </Frame>
    </div>
  );
}
