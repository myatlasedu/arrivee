import type { Metadata } from "next";
import { DailyReportPage } from "@/components/admissions/daily-report";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Daily report" };

export default function Page() {
  return (
    <PageBody>
      <DailyReportPage />
    </PageBody>
  );
}
