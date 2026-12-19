import type { Metadata } from "next";
import { SectionPage } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Fees" };

export default function FeesPage() {
  return <SectionPage slug="fees" />;
}
