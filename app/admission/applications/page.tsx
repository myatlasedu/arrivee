import type { Metadata } from "next";
import { ApplicationsPage } from "@/components/admissions/applications";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Applications" };

export default function Page() {
  return (
    <PageBody>
      <ApplicationsPage />
    </PageBody>
  );
}
