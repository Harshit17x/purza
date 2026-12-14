import { connection } from "next/server";
import { DemoScreen } from "@/components/live/demo-screen";
import type { Metadata } from "next";
import { LiveScreen } from "@/components/live/live-screen";
import { Navbar } from "@/components/site/navbar";

export const metadata: Metadata = {
  title: "Live · Purza",
  description: "Watch a breakdown get solved: the factory's and the shops' Telegram chats, live.",
};

export default async function LivePage() {
  await connection();
  return (
    <>
      <Navbar />
      <main className="live-ui bg-paper pt-10 pb-12">
        {process.env.NEXT_PUBLIC_USE_MOCKS === "1" ? (
          <>
            <p className="wrap notice mb-6">
              Offline preview · The Telegram feed needs a database. This replay runs locally.
            </p>
            <DemoScreen />
          </>
        ) : (
          <LiveScreen
            simulation={process.env.SIM_MODE === "1"}
            bot={!!process.env.TELEGRAM_BOT_TOKEN}
          />
        )}
      </main>
    </>
  );
}
