import type { Metadata } from "next";
import { SectionPage } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Branding and portal" };

export default function BrandingPage() {
  return <SectionPage slug="branding" />;
}
