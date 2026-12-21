import type { Metadata } from "next";
import { WalkInEnquiry } from "@/components/reception/enquiry";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Admission enquiry" };

export default function Page() {
  return (
    <PageBody>
      <WalkInEnquiry />
    </PageBody>
  );
}
