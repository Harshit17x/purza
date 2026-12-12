import { LogoMark } from "@/components/brand/logo";
import { Navbar } from "@/components/site/navbar";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <Navbar />
      <main className="grid min-h-[80dvh] place-items-center px-5 py-24">
        <div className="max-w-lg text-center">
          <LogoMark className="mx-auto h-12 w-12" />
          <p className="eyebrow mt-6">404</p>
          <h1 className="display mt-2 text-4xl text-cream">This page isn&apos;t ready yet.</h1>
          <p className="mt-4 text-lg text-muted">The home page is ready to explore.</p>
          <ButtonLink href="/" size="lg" className="mt-8">
            Back to Purza
          </ButtonLink>
        </div>
      </main>
    </>
  );
}
