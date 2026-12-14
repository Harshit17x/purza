import { Navbar } from "@/components/site/navbar";
import { Footer } from "@/components/site/footer";
import { Network } from "@/components/landing/story";
import { Cost } from "@/components/landing/cost";
import Link from "next/link";
export default function About() {
  return (
    <>
      <Navbar />
      <main>
        <Network />
        <section className="wrap panel prose-box">
          <h1 className="display">Why Purza?</h1>
          <p>
            When a conveyor stops, the spare might be sitting on a shelf down the road. Purza helps
            Nagpur factories check local stock, including the handwritten registers that online
            catalogues miss.
          </p>
          <p>
            Our matcher considers inventory freshness, part family, machinery and previous replies.
            A lead becomes an offer when a supplier confirms it. An exact match takes priority over
            an unverified alternative. Supplier details appear after acceptance.
          </p>
          <h3>What the demo measures</h3>
          <p>
            121 development cases and 39 held-out cases check part identification, including when to
            ask for more information. These checks cover text designations. A pilot with local
            dealers would measure time to a usable quote and time to handover.
          </p>
          <p>
            The interactive workspace and replay use fictional businesses, prices, trust signals and
            transport. Telegram requires a configured bot. Photo and voice recognition require a
            configured reader. Rider movements, shelf checks and GST badges are illustrative. No
            payment or actual order is created.
          </p>
          <Link href="/supplier" className="action dark">
            Try publishing a stock sheet →
          </Link>
        </section>
        <Cost />
      </main>
      <Footer />
    </>
  );
}
