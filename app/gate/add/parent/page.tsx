import type { Metadata } from "next";
import { ParentVisitor } from "@/components/gate/add";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Parent visitor" };

export default function Page() {
  return (
    <PageBody>
      <ParentVisitor />
    </PageBody>
  );
}
