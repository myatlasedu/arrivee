import type { Metadata } from "next";
import { PageBody } from "@/components/setup/section-page";
import { StaffPage } from "@/components/setup/staff";

export const metadata: Metadata = { title: "Reception" };

export default function ReceptionPage() {
  return (
    <PageBody>
      <StaffPage role="reception" />
    </PageBody>
  );
}
