import type { Metadata } from "next";
import { FamilyFilePage } from "@/components/admissions/family-file";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Family" };

// The id is read inside the page (useParams), within PageBody's Suspense, so the shell stays shared across families
export default function Page() {
  return (
    <PageBody>
      <FamilyFilePage />
    </PageBody>
  );
}
