import type { Metadata } from "next";
import { ChooseVisitor } from "@/components/gate/add";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Add a visitor" };

export default function Page() {
  return (
    <PageBody>
      <ChooseVisitor />
    </PageBody>
  );
}
