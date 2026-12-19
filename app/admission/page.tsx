import type { Metadata } from "next";
import { AdmissionsHome } from "@/components/admissions/home";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Home" };

// The admissions team starts at Home: every campus's admissions at a glance
export default function Page() {
  return (
    <PageBody>
      <AdmissionsHome />
    </PageBody>
  );
}
