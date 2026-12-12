import { Cost } from "@/components/landing/cost";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { FinalCta, Impact } from "@/components/landing/impact-cta";
import { MessageTicker } from "@/components/landing/message-ticker";
import { Playground } from "@/components/landing/playground";
import { MessyData } from "@/components/landing/messy-data";
import { Trust } from "@/components/landing/trust";
import { Grow, Who } from "@/components/landing/who-grow";
import { Footer } from "@/components/site/footer";
import { Navbar } from "@/components/site/navbar";
import { parsedExamples } from "@/lib/server/examples";

export default function Home() {
  const examples = parsedExamples();
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <MessageTicker items={examples} />
        <Playground />
        <Cost />
        <HowItWorks />
        <MessyData />
        <Trust />
        <Who />
        <Grow />
        <Impact />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
