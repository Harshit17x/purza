import { Navbar } from "@/components/site/navbar";
import { Footer } from "@/components/site/footer";
import { MocksGate } from "@/lib/client/mock-provider";
import { Directory } from "@/components/live/directory";

export const metadata = {
  title: "Supplier network · Purza",
  description: "Explore the demo supplier directory for Nagpur by area and part family.",
};
export default function NetworkPage() {
  return (
    <>
      <Navbar />
      <main className="wrap directory">
        <MocksGate>
          <Directory />
        </MocksGate>
      </main>
      <Footer />
    </>
  );
}
