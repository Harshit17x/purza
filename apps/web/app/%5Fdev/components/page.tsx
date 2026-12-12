import type { Metadata } from "next";
import { ComponentsGallery } from "@/components/dev/components-gallery";

export const metadata: Metadata = {
  title: "Components — Purza Night Shift",
  description: "Phase 1 component story gallery covering all Purza states.",
};

export default function ComponentsPage() {
  return <ComponentsGallery />;
}
