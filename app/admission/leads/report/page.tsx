import type { Metadata } from "next";
import { LeadReportPage } from "@/components/admissions/lead-report";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Lead report" };

export default function Page() {
  return (
    <PageBody>
      <LeadReportPage />
    </PageBody>
  );
}
