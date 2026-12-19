import type { Metadata } from "next";
import { VisitDayPage } from "@/components/admissions/visits";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Visit day" };

export default function Page() {
  return (
    <PageBody>
      <VisitDayPage />
    </PageBody>
  );
}
