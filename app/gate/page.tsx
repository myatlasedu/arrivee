import type { Metadata } from "next";
import { GateToday } from "@/components/gate/home";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Today at the gate" };

export default function Page() {
  return (
    <PageBody>
      <GateToday />
    </PageBody>
  );
}
