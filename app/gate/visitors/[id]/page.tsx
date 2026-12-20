import type { Metadata } from "next";
import { VisitorPass } from "@/components/gate/visitor";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Visitor pass" };

export default function Page() {
  return (
    <PageBody>
      <VisitorPass />
    </PageBody>
  );
}
