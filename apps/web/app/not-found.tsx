import { PixelSprite } from "@/components/pixel/pixel-sprite";
import { BEARING } from "@/components/pixel/sprites";
import { Navbar } from "@/components/site/navbar";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <Navbar />
      <main className="stars relative grid min-h-dvh place-items-center overflow-hidden px-6 py-32">
        <div className="pointer-events-none absolute -right-24 -bottom-24 w-96 opacity-60">
          <PixelSprite sprite={BEARING} fps={6} />
        </div>
        <div className="relative max-w-2xl text-center">
          <p className="pixel text-2xl text-pink">ERROR 404</p>
          <h1 className="display mt-3 text-[clamp(3rem,9vw,7rem)] text-cream">
            This part isn&apos;t <span className="pixel text-orange">on the shelf</span> yet.
          </h1>
          <p className="mt-6 text-lg text-muted">
            This screen is being built. The landing page is ready to explore.
          </p>
          <ButtonLink href="/" size="lg" arrow className="mt-8">
            Back to Purza
          </ButtonLink>
        </div>
      </main>
    </>
  );
}
