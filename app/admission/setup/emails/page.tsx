import type { Metadata } from "next";
import { SectionPage } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Emails" };

export default function EmailsPage() {
  return <SectionPage slug="emails" />;
}
