import type { Metadata } from "next";
import { SectionPage } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Campuses and gates" };

export default function CampusesPage() {
  return <SectionPage slug="campuses" />;
}
