import { BearingStage } from "@/components/bearing/bearing-stage";
import { Cost } from "@/components/landing/cost";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Impact } from "@/components/landing/impact-cta";
import { MessageTicker } from "@/components/landing/message-ticker";
import { Outro } from "@/components/landing/outro";
import { Playground } from "@/components/landing/playground";
import { Story } from "@/components/landing/story";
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
      <BearingStage />
      <Navbar />
      <main>
        <Story />
        <MessageTicker items={examples} />
        <Playground />
        <Cost />
        <HowItWorks />
        <MessyData />
        <Trust />
        <Who />
        <Grow />
        <Impact />
        <Outro />
      </main>
      <Footer compact />
    </>
  );
}
