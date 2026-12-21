import type { Metadata } from "next";
import { Approvals } from "@/components/reception/boards";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Approvals" };

export default function Page() {
  return (
    <PageBody>
      <Approvals />
    </PageBody>
  );
}
