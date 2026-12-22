import type { Metadata } from "next";
import { PageBody } from "@/components/setup/section-page";
import { StaffPage } from "@/components/setup/staff";

export const metadata: Metadata = { title: "Finance team" };

export default function FinanceTeamPage() {
  return (
    <PageBody>
      <StaffPage role="finance" />
    </PageBody>
  );
}
