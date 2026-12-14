import { connection } from "next/server";
import type { Metadata } from "next";
import { ControlRoomScreen } from "@/components/live/control-room";
import { Footer } from "@/components/site/footer";
import { Navbar } from "@/components/site/navbar";

export const metadata: Metadata = {
  title: "Control room · Purza",
  description: "Every open breakdown request: who Purza asked, what they said, and the offers.",
};

export default async function ControlRoomPage() {
  await connection();
  return (
    <>
      <Navbar />
      <main className="live-ui bg-paper pt-10 pb-16">
        <ControlRoomScreen
          simulation={process.env.SIM_MODE === "1" || process.env.NEXT_PUBLIC_USE_MOCKS === "1"}
        />
      </main>
      <Footer />
    </>
  );
}
