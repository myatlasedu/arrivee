import type { Metadata } from "next";
import { CloseDay } from "@/components/reception/boards";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Close the day" };

export default function Page() {
  return (
    <PageBody>
      <CloseDay />
    </PageBody>
  );
}
