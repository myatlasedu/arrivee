import type { Metadata } from "next";
import { SlotsPage } from "@/components/admissions/slots";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Calendar and slots" };

export default function Page() {
  return (
    <PageBody>
      <SlotsPage />
    </PageBody>
  );
}
