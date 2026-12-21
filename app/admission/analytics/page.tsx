import type { Metadata } from "next";
import { AnalyticsPage } from "@/components/admissions/analytics";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Analytics" };

export default function Page() {
  return (
    <PageBody>
      <AnalyticsPage />
    </PageBody>
  );
}
