"use client";

import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "@/lib/client/gsap";

/**
 * Page-wide scroll motion, driven by data attributes so sections stay declarative:
 * - data-speed="1.5"  the element floats against the scroll (parallax), scrubbed.
 * - data-float        idle bobbing; put it on an inner element, not on a data-speed one.
 * - data-pop          pixel pop-in (stepped scale) when it scrolls into view.
 * Mount once, after the sections. Nothing runs under reduced motion.
 */
export function ScrollFx() {
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      gsap.utils.toArray<HTMLElement>("[data-speed]").forEach((el) => {
        const s = parseFloat(el.dataset.speed ?? "1");
        gsap.fromTo(
          el,
          { y: s * 70 },
          {
            y: s * -70,
            ease: "none",
            scrollTrigger: {
              trigger: el.closest("section") ?? el,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.6,
            },
          },
        );
      });
      gsap.utils.toArray<HTMLElement>("[data-float]").forEach((el, i) => {
        gsap.to(el, {
          y: "+=14",
          rotation: i % 2 ? 3 : -3,
          duration: 1.8 + (i % 4) * 0.45,
          ease: "sine.inOut",
          yoyo: true,
          repeat: -1,
        });
      });
      gsap.set("[data-pop]", { scale: 0.5, autoAlpha: 0 });
      ScrollTrigger.batch("[data-pop]", {
        start: "top 88%",
        once: true,
        onEnter: (els) =>
          gsap.to(els, { scale: 1, autoAlpha: 1, duration: 0.4, ease: "steps(5)", stagger: 0.08 }),
      });
    });
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
  });
  return null;
}
