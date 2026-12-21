import type { Metadata } from "next";
import { DeskAnalytics } from "@/components/reception/analytics";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Desk analytics" };

export default function Page() {
  return (
    <PageBody>
      <DeskAnalytics />
    </PageBody>
  );
}
