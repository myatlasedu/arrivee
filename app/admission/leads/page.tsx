import type { Metadata } from "next";
import { LeadsPage } from "@/components/admissions/leads";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Leads" };

export default function Page() {
  return (
    <PageBody>
      <LeadsPage />
    </PageBody>
  );
}
