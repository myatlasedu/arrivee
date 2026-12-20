import type { Metadata } from "next";
import { VisitorLog } from "@/components/gate/visitors";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Visitors" };

export default function Page() {
  return (
    <PageBody>
      <VisitorLog />
    </PageBody>
  );
}
