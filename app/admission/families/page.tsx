import type { Metadata } from "next";
import { FamiliesPage } from "@/components/admissions/families";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Families" };

export default function Page() {
  return (
    <PageBody>
      <FamiliesPage />
    </PageBody>
  );
}
