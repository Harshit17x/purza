import { Story, Network } from "@/components/landing/story";
import { Playground } from "@/components/landing/playground";
import { Footer } from "@/components/site/footer";
import { Navbar } from "@/components/site/navbar";
export default function Home() {
  return (
    <>
      <Navbar />
      <main>
        <Story />
        <Playground />
        <Network />
      </main>
      <Footer compact />
    </>
  );
}
