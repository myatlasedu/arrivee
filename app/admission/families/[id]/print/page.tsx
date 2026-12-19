import type { Metadata } from "next";
import { FamilyPrint } from "@/components/admissions/family-print";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Family file" };

// The id is read inside the page (useParams), within PageBody's Suspense, so the shell stays shared across families
export default function Page() {
  return (
    <PageBody>
      <FamilyPrint />
    </PageBody>
  );
}
