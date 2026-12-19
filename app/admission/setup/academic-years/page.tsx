import type { Metadata } from "next";
import { AcademicYearsPage } from "@/components/setup/academic-years";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Academic years" };

export default function Page() {
  return (
    <PageBody>
      <AcademicYearsPage />
    </PageBody>
  );
}
