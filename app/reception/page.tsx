import type { Metadata } from "next";
import { ReceptionToday } from "@/components/reception/today";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Reception today" };

export default function Page() {
  return (
    <PageBody>
      <ReceptionToday />
    </PageBody>
  );
}
