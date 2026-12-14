import { Navbar } from "@/components/site/navbar";
import { Footer } from "@/components/site/footer";
import { Workshop } from "@/components/workshop";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ part?: string; qty?: string; area?: string; urgency?: string }>;
}) {
  const q = await searchParams;
  const initial = [
    q.part ?? "",
    q.area,
    q.urgency === "today" ? "today" : q.urgency === "line_down" ? "line down" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <>
      <Navbar />
      <Workshop
        key={initial + "|" + q.qty}
        role="supplier"
        initial={initial}
        qty={Number(q.qty) || 2}
        database={
          process.env.SIM_MODE === "1" &&
          process.env.NEXT_PUBLIC_USE_MOCKS !== "1" &&
          !!process.env.SUPABASE_DB_URL
        }
      />
      <Footer />
    </>
  );
}
