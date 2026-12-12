import Link from "next/link";
import { PixelSprite } from "@/components/pixel/pixel-sprite";
import { BEARING_SMALL } from "@/components/pixel/sprites";
import { cn } from "@/lib/client/cn";

/** Pixel bearing mark; spins while on screen. */
export function LogoMark({ className }: { className?: string }) {
  return <PixelSprite sprite={BEARING_SMALL} fps={8} className={cn("h-9 w-9", className)} />;
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="Purza home"
      className={cn("group flex items-center gap-2.5", className)}
    >
      <LogoMark className="transition-transform duration-300 [transition-timing-function:steps(4)] group-hover:rotate-90" />
      <span className="flex flex-col leading-none">
        <span className="pixel text-2xl font-bold tracking-wide text-cream">PURZA</span>
        <span lang="hi" className="mt-0.5 text-[0.7rem] text-orange">
          पुर्ज़ा
        </span>
      </span>
    </Link>
  );
}
