import type { Metadata } from "next";
import { SectionPage } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Visit slots" };

export default function VisitSlotsPage() {
  return <SectionPage slug="visit-slots" />;
}
