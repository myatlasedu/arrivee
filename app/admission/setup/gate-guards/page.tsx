import type { Metadata } from "next";
import { PageBody } from "@/components/setup/section-page";
import { StaffPage } from "@/components/setup/staff";

export const metadata: Metadata = { title: "Gate guards" };

export default function GateGuardsPage() {
  return (
    <PageBody>
      <StaffPage role="guard" />
    </PageBody>
  );
}
