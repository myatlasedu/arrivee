import type { Metadata } from "next";
import { OnCampus } from "@/components/reception/boards";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "On campus now" };

export default function Page() {
  return (
    <PageBody>
      <OnCampus />
    </PageBody>
  );
}
