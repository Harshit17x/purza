"use client";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP, ScrollTrigger, ScrambleTextPlugin, SplitText);
}

/** Media query for motion-safe animation; wrap timelines in gsap.matchMedia().add(MOTION_OK, …). */
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";

/** Characters used when pixel text scrambles. */
export const PIXEL_CHARS = "█▓▒░▚▞▙▟<>/#";

export { gsap, ScrambleTextPlugin, ScrollTrigger, SplitText, useGSAP };
