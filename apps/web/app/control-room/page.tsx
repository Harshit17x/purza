import type { Metadata } from "next";
import { ControlRoomScreen } from "@/components/live/control-room";
import { Footer } from "@/components/site/footer";
import { Navbar } from "@/components/site/navbar";

export const metadata: Metadata = {
  title: "Control room · Purza",
  description: "Every open breakdown request: who Purza asked, what they said, and the offers.",
};

export default function ControlRoomPage() {
  return (
    <>
      <Navbar />
      <main className="bg-paper pt-28 pb-16">
        <ControlRoomScreen />
      </main>
      <Footer />
    </>
  );
}
