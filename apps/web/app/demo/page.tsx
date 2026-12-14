import type { Metadata } from "next";
import { DemoScreen } from "@/components/live/demo-screen";
import { Footer } from "@/components/site/footer";
import { Navbar } from "@/components/site/navbar";

export const metadata: Metadata = {
  title: "Live demo · Purza",
  description: "Watch one breakdown request go from a WhatsApp message to a part at the gate.",
};

export default function DemoPage() {
  return (
    <>
      <Navbar />
      <main className="bg-paper pt-28 pb-16">
        <DemoScreen />
      </main>
      <Footer />
    </>
  );
}
