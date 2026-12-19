import type { Metadata } from "next";
import { PageBody } from "@/components/setup/section-page";
import { StaffPage } from "@/components/setup/staff";

export const metadata: Metadata = { title: "Counsellors" };

export default function CounsellorsPage() {
  return (
    <PageBody>
      <StaffPage role="counsellor" />
    </PageBody>
  );
}
