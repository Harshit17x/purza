import { BearingArt } from "@/components/brand/bearing-art";
import { ButtonLink } from "@/components/ui/button";
import { Navbar } from "@/components/site/navbar";

export default function NotFound() {
  return (
    <>
      <Navbar />
      <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-lime px-6 py-32">
        <div className="pointer-events-none absolute -right-24 -bottom-24 w-96 opacity-80">
          <BearingArt label="PART NOT FOUND · 404 · " />
        </div>
        <div className="relative max-w-2xl text-center">
          <p className="font-mono text-sm font-semibold tracking-widest uppercase">404</p>
          <h1 className="display mt-3 text-[clamp(3rem,9vw,7rem)] leading-[0.9]">
            This part isn&apos;t <span className="font-serif font-normal italic">on the shelf</span>{" "}
            yet.
          </h1>
          <p className="mt-6 text-lg">
            This screen is being built. The landing page is ready to explore.
          </p>
          <ButtonLink href="/" tone="ink" size="lg" arrow className="mt-8">
            Back to Purza
          </ButtonLink>
        </div>
      </main>
    </>
  );
}
