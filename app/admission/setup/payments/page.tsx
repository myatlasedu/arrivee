import type { Metadata } from "next";
import { SectionPage } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Payments" };

export default function PaymentsPage() {
  return <SectionPage slug="payments" />;
}
