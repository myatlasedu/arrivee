import type { Metadata } from "next";
import { SectionPage } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Fee plans" };

// The admin's Your school > Fees page, the same plans and drawer
export default function Page() {
  return <SectionPage slug="fees" />;
}
