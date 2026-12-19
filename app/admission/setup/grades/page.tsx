import type { Metadata } from "next";
import { SectionPage } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Grades" };

export default function GradesPage() {
  return <SectionPage slug="grades" />;
}
