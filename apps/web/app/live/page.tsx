import type { Metadata } from "next";
import { LiveScreen } from "@/components/live/live-screen";
import { Navbar } from "@/components/site/navbar";

export const metadata: Metadata = {
  title: "Live · Purza",
  description: "Watch a breakdown get solved: the factory's and the shops' Telegram chats, live.",
};

export default function LivePage() {
  return (
    <>
      <Navbar />
      <main className="bg-paper pt-28 pb-12">
        <LiveScreen />
      </main>
    </>
  );
}
