import type { Metadata } from "next";
import { DemoScreen } from "@/components/live/demo-screen";
import { Footer } from "@/components/site/footer";
import { Navbar } from "@/components/site/navbar";

export const metadata: Metadata = {
  title: "Breakdown replay · Purza",
  description: "Watch one breakdown request go from a Telegram message to a part at the gate.",
};

export default function DemoPage() {
  return (
    <>
      <Navbar />
      <main className="live-ui bg-paper pt-10 pb-16">
        <DemoScreen />
      </main>
      <Footer />
    </>
  );
}
