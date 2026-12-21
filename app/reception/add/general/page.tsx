import type { Metadata } from "next";
import { GeneralVisitor } from "@/components/gate/add";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "General visitor" };

export default function Page() {
  return (
    <PageBody>
      <GeneralVisitor />
    </PageBody>
  );
}
