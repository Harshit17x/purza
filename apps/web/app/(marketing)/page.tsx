import { Cost } from "@/components/landing/cost";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { FinalCta, Numbers } from "@/components/landing/numbers";
import { Playground } from "@/components/landing/playground";
import { Trust } from "@/components/landing/trust";
import { Who } from "@/components/landing/who";
import { Footer } from "@/components/site/footer";
import { Navbar } from "@/components/site/navbar";

export default function Home() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <HowItWorks />
        <Playground />
        <Who />
        <Trust />
        <Cost />
        <Numbers />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
