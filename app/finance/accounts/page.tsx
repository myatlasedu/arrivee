import type { Metadata } from "next";
import { SectionPage } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Payment accounts" };

// The admin's Your school > Payments page: how families pay each campus
export default function Page() {
  return <SectionPage slug="payments" />;
}
