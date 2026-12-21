import type { Metadata } from "next";
import { Deliveries } from "@/components/reception/lists";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Deliveries" };

export default function Page() {
  return (
    <PageBody>
      <Deliveries />
    </PageBody>
  );
}
